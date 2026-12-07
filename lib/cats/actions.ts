"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/guards";

export type ActionResult = { error: string };

function fileExtension(name: string): string {
  const match = name.match(/\.[a-zA-Z0-9]+$/);
  return match ? match[0].toLowerCase() : "";
}

async function uploadFile(
  file: File | null,
  bucket: "cat-photos" | "vaccination-certs",
  userId: string,
): Promise<string | null> {
  if (!file || file.size === 0) return null;

  const allowed = bucket === "cat-photos" ? [".jpg", ".jpeg", ".png", ".webp"] : [".jpg", ".jpeg", ".png", ".webp", ".pdf"];
  const ext = fileExtension(file.name);
  if (!allowed.includes(ext)) {
    throw new Error(bucket === "cat-photos" ? "Photo must be a JPG, PNG, or WEBP image." : "Certificate must be a JPG, PNG, WEBP image or a PDF.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Files must be 5 MB or smaller.");
  }

  const supabase = await createClient();
  const path = `${userId}/${Date.now()}${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  return path;
}

function readCatForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? "").trim(),
    breed: String(formData.get("breed") ?? "").trim(),
    sex: String(formData.get("sex") ?? "") === "male" ? "male" : "female",
    birth_date: String(formData.get("birth_date") ?? "") || null,
    city: String(formData.get("city") ?? "").trim(),
    state: String(formData.get("state") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim() || null,
  };
}

export async function createCat(formData: FormData): Promise<void | ActionResult> {
  const session = await getSession();
  if (!session) redirect("/login");

  const values = readCatForm(formData);
  if (!values.name || !values.breed || !values.city || !values.state) {
    return { error: "Please fill in name, breed, city, and state." };
  }

  const photo = formData.get("photo") as File | null;
  const cert = formData.get("certificate") as File | null;
  if (!cert || cert.size === 0) {
    return { error: "A vaccination certificate is required — it is what admins verify." };
  }

  try {
    const supabase = await createClient();

    const photoPath = await uploadFile(photo, "cat-photos", session.userId);
    const certPath = await uploadFile(cert, "vaccination-certs", session.userId);

    let photoUrl: string | null = null;
    if (photoPath) {
      const { data } = supabase.storage.from("cat-photos").getPublicUrl(photoPath);
      photoUrl = data.publicUrl;
    }

    const { error } = await supabase.from("cats").insert({
      owner_id: session.userId,
      ...values,
      photo_url: photoUrl,
      vaccination_cert_url: certPath,
      vaccination_status: "pending",
    });

    if (error) return { error: `Could not save the cat profile: ${error.message}` };

    revalidatePath("/dashboard");
    redirect("/dashboard");
  } catch (thrown) {
    if (thrown && typeof thrown === "object" && "digest" in thrown) throw thrown;
    return { error: thrown instanceof Error ? thrown.message : "Something went wrong. Please try again." };
  }
}

export async function updateCat(formData: FormData): Promise<void | ActionResult> {
  const session = await getSession();
  if (!session) redirect("/login");

  const catId = String(formData.get("cat_id") ?? "");
  if (!catId) return { error: "Missing cat id." };

  const values = readCatForm(formData);
  if (!values.name || !values.breed || !values.city || !values.state) {
    return { error: "Please fill in name, breed, city, and state." };
  }

  try {
    const supabase = await createClient();

    const { data: existing } = await supabase
      .from("cats")
      .select("owner_id, photo_url, vaccination_cert_url, vaccination_status")
      .eq("id", catId)
      .single();

    if (!existing || existing.owner_id !== session.userId) {
      return { error: "Cat not found." };
    }

    const photo = formData.get("photo") as File | null;
    const cert = formData.get("certificate") as File | null;

    const photoPath = await uploadFile(photo, "cat-photos", session.userId);
    const certPath = await uploadFile(cert, "vaccination-certs", session.userId);

    let photoUrl = existing.photo_url;
    if (photoPath) {
      const { data } = supabase.storage.from("cat-photos").getPublicUrl(photoPath);
      photoUrl = data.publicUrl;
    }

    const { error } = await supabase
      .from("cats")
      .update({
        ...values,
        photo_url: photoUrl,
        vaccination_cert_url: certPath ?? existing.vaccination_cert_url,
        // Any new certificate upload re-enters the verification queue.
        ...(certPath ? { vaccination_status: "pending" } : {}),
      })
      .eq("id", catId);

    if (error) return { error: `Could not update the cat profile: ${error.message}` };

    revalidatePath("/dashboard");
    revalidatePath(`/cats/${catId}`);
    redirect(`/cats/${catId}`);
  } catch (thrown) {
    if (thrown && typeof thrown === "object" && "digest" in thrown) throw thrown;
    return { error: thrown instanceof Error ? thrown.message : "Something went wrong. Please try again." };
  }
}

function storagePathFromPublicUrl(url: string, bucket: string): string | null {
  try {
    const { pathname } = new URL(url);
    const marker = `/object/public/${bucket}/`;
    const index = pathname.indexOf(marker);
    if (index === -1) return null;
    return decodeURIComponent(pathname.slice(index + marker.length));
  } catch {
    return null;
  }
}

export async function deleteCatAction(formData: FormData): Promise<void> {
  await deleteCat(formData);
}

export async function deleteCat(formData: FormData): Promise<ActionResult | void> {
  const session = await getSession();
  if (!session) redirect("/login");

  const catId = String(formData.get("cat_id") ?? "");
  if (!catId) return { error: "Missing cat id." };

  const supabase = await createClient();

  const { data: cat } = await supabase
    .from("cats")
    .select("owner_id, photo_url, vaccination_cert_url")
    .eq("id", catId)
    .single();

  if (!cat || cat.owner_id !== session.userId) {
    return { error: "Cat not found." };
  }

  const { error } = await supabase
    .from("cats")
    .delete()
    .eq("id", catId)
    .eq("owner_id", session.userId);

  if (error) return { error: "Could not delete this cat." };

  // Best-effort cleanup of uploaded files; match requests cascade in Postgres.
  const photoPath = cat.photo_url ? storagePathFromPublicUrl(cat.photo_url, "cat-photos") : null;
  if (photoPath) {
    await supabase.storage.from("cat-photos").remove([photoPath]);
  }
  if (cat.vaccination_cert_url) {
    await supabase.storage.from("vaccination-certs").remove([cat.vaccination_cert_url]);
  }

  revalidatePath("/dashboard");
  revalidatePath("/discover");
  redirect("/dashboard");
}

export async function deactivateCatAction(formData: FormData): Promise<void> {
  await deactivateCat(formData);
}

export async function deactivateCat(formData: FormData): Promise<ActionResult | void> {  const session = await getSession();
  if (!session) redirect("/login");

  const catId = String(formData.get("cat_id") ?? "");
  const supabase = await createClient();

  const { error } = await supabase
    .from("cats")
    .update({ is_active: false })
    .eq("id", catId)
    .eq("owner_id", session.userId);

  if (error) return { error: "Could not deactivate this cat." };

    revalidatePath("/dashboard");
    redirect("/dashboard");
}

