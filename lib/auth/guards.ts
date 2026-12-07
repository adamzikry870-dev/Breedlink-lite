import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export type Session = {
  userId: string;
  email: string;
  profile: Profile | null;
};

/**
 * Returns the signed-in user and their profile row, or null when logged out.
 * Callers decide how to react (redirect, 404, or render a public variant).
 */
export async function getSession(): Promise<Session | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return { userId: user.id, email: user.email ?? "", profile: profile ?? null };
}

/** Redirects to /login when signed out, and to /onboarding when the profile is incomplete. */
export async function requireProfile(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");

  const { full_name: fullName, phone } = session.profile ?? {};
  const onboarded = Boolean(fullName && phone);
  if (!onboarded) redirect("/onboarding");

  return session;
}

/** Redirects to /login when signed out and to /dashboard when not an admin. */
export async function requireAdmin(): Promise<Session> {
  const session = await requireProfile();
  if (session.profile?.role !== "admin") redirect("/dashboard");
  return session;
}
