"use server";

import { revalidatePath, refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/guards";

export type RequestActionResult = { error: string };

export async function sendMatchRequest(formData: FormData): Promise<RequestActionResult | void> {
  const session = await getSession();
  if (!session) redirect("/login");

  const fromCatId = String(formData.get("from_cat_id") ?? "");
  const toCatId = String(formData.get("to_cat_id") ?? "");
  const message = String(formData.get("message") ?? "").trim() || null;

  if (!fromCatId || !toCatId) return { error: "Please pick one of your cats to send from." };
  if (fromCatId === toCatId) return { error: "You cannot match a cat with itself." };

  const supabase = await createClient();

  // Fetch the target cat first to return a friendly error when RLS hides it.
  const { data: target } = await supabase
    .from("cats")
    .select("id, name, owner_id")
    .eq("id", toCatId)
    .single();
  if (!target) return { error: "This cat is not available for matching." };

  const { data: fromCat } = await supabase
    .from("cats")
    .select("id, name")
    .eq("id", fromCatId)
    .eq("owner_id", session.userId)
    .single();
  if (!fromCat) return { error: "Pick one of your own cats." };

  const { error } = await supabase.from("match_requests").insert({
    from_cat_id: fromCatId,
    to_cat_id: toCatId,
    from_owner_id: session.userId,
    to_owner_id: target.owner_id,
    message,
    status: "pending",
  });

  if (error) {
    if (error.code === "23505") return { error: "You already sent a request between these two cats." };
    if (error.code === "42501") return { error: "This cat is not accepting match requests." };
    return { error: `Could not send the request: ${error.message}` };
  }

  revalidatePath("/requests");
  redirect("/requests");
}

export async function respondToRequest(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) redirect("/login");

  const requestId = String(formData.get("request_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!["accepted", "declined", "cancelled"].includes(decision)) return;

  const supabase = await createClient();
  // Only a pending request may transition; final states are terminal so a
  // declined or cancelled request can never be revived by a crafted POST.
  await supabase
    .from("match_requests")
    .update({
      status: decision,
      responded_at: new Date().toISOString(),
    })
    .eq("id", requestId)
    .eq("status", "pending")
    // Only the recipient may accept/decline; only the sender may cancel.
    .eq(decision === "cancelled" ? "from_owner_id" : "to_owner_id", session.userId);

  revalidatePath("/requests");
  // Re-run the current route so the badge and request status update in place.
  refresh();
}

export async function dismissRequest(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) redirect("/login");

  const requestId = String(formData.get("request_id") ?? "");
  if (!requestId) return;

  const supabase = await createClient();
  const isSender = String(formData.get("role") ?? "") === "sender";

  const { data: request } = await supabase
    .from("match_requests")
    .select("id, from_owner_id, to_owner_id, dismissed_from, dismissed_to")
    .eq("id", requestId)
    .or(`from_owner_id.eq.${session.userId},to_owner_id.eq.${session.userId}`)
    .single();
  if (!request) return;

  const dismissedFrom = isSender ? true : request.dismissed_from;
  const dismissedTo = isSender ? request.dismissed_to : true;

  if (dismissedFrom && dismissedTo) {
    // Both sides are done with it — delete so the table does not accumulate.
    await supabase.from("match_requests").delete().eq("id", requestId);
  } else {
    await supabase
      .from("match_requests")
      .update(isSender ? { dismissed_from: true } : { dismissed_to: true })
      .eq("id", requestId);
  }

  revalidatePath("/requests");
  refresh();
}
