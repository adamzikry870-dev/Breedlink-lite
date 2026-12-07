"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/guards";

export type AdminActionResult = { error: string };

async function requireAdminId(): Promise<string> {
  const session = await getSession();
  if (!session || session.profile?.role !== "admin") {
    throw new Error("Admins only.");
  }
  return session.userId;
}

export async function reviewCertificate(
  formData: FormData,
): Promise<AdminActionResult | void> {
  let adminId: string;
  try {
    adminId = await requireAdminId();
  } catch {
    return { error: "Only admins can review certificates." };
  }

  const catId = String(formData.get("cat_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!catId || !["verified", "rejected"].includes(decision)) {
    return { error: "Invalid review action." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("cats")
    .update({
      vaccination_status: decision,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", catId)
    .eq("vaccination_status", "pending");

  if (error) return { error: `Could not save the review: ${error.message}` };

  revalidatePath("/admin/overview");
  revalidatePath("/admin/verifications");
  revalidatePath("/admin/verified");
  revalidatePath("/admin/rejected");
  revalidatePath("/admin/cats");
  revalidatePath("/admin/history");
  revalidatePath("/dashboard");
  revalidatePath("/discover");
  revalidatePath(`/cats/${catId}`);
}

/**
 * Form-facing wrapper for the review decision. Redirects back to the
 * verification queue with a flash message so the admin sees the decision
 * landed instead of a stale detail page that no longer reflects the queue.
 */
export async function reviewCertificateAction(formData: FormData): Promise<void> {
  const result = await reviewCertificate(formData);
  const catId = String(formData.get("cat_id") ?? "");
  const decision = String(formData.get("decision") ?? "");

  if (result?.error) {
    // keep the admin on the review page to see what went wrong
    if (catId) revalidatePath(`/admin/verifications/${catId}`);
    return;
  }

  revalidatePath(`/admin/verifications/${catId}`);
  redirect(`/admin/verifications?reviewed=${decision === "verified" ? "verified" : "rejected"}`);
}

/**
 * Admin-side cat profile edit. Updates only owner-editable profile fields —
 * vaccination_status/reviewed_by/reviewed_at stay under the review action and
 * the guard_cat_verification trigger, which allows admins to set them but
 * keeps owners out. The status override here is intentionally limited to the
 * two admin-driven states the review workflow uses.
 */
export async function adminUpdateCat(
  formData: FormData,
): Promise<AdminActionResult | void> {
  const session = await getSession();
  if (!session || session.profile?.role !== "admin") {
    return { error: "Only admins can manage cat profiles." };
  }

  const catId = String(formData.get("cat_id") ?? "");
  if (!catId) return { error: "Missing cat id." };

  const values = {
    name: String(formData.get("name") ?? "").trim(),
    breed: String(formData.get("breed") ?? "").trim(),
    sex: (String(formData.get("sex") ?? "") === "female" ? "female" : "male") as "male" | "female",
    birth_date: String(formData.get("birth_date") ?? "") || null,
    city: String(formData.get("city") ?? "").trim(),
    state: String(formData.get("state") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim() || null,
    is_active: formData.get("is_active") === "on",
  };

  if (!values.name || !values.breed || !values.city || !values.state) {
    return { error: "Please fill in name, breed, city, and state." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("cats").update(values).eq("id", catId);

  if (error) return { error: `Could not update the cat profile: ${error.message}` };

  revalidatePath("/admin/overview");
  revalidatePath("/admin/verifications");
  revalidatePath("/admin/verified");
  revalidatePath("/admin/rejected");
  revalidatePath("/admin/cats");
  revalidatePath(`/admin/verifications/${catId}`);
  revalidatePath(`/cats/${catId}`);
}

export async function adminUpdateCatAction(formData: FormData): Promise<void> {
  await adminUpdateCat(formData);
}
