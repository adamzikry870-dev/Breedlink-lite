import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { VerificationBadge } from "@/components/status-badge";
import { MatchRequestForm } from "@/components/match-request-form";
import { deactivateCatAction } from "@/lib/cats/actions";
import { DeleteCatButton } from "@/components/delete-cat-button";
import { getSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { calculateAge } from "@/lib/cat-utils";
import { computeMatchScore } from "@/lib/match-score";
import { CatIcon, CatMarkIcon } from "@/components/icons";

export const instant = false;

type CatDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function CatDetailPage({ params }: CatDetailPageProps) {
  const { id } = await params;
  const session = await getSession();
  const supabase = await createClient();

  const { data: cat } = await supabase.from("cats").select("*").eq("id", id).single();
  if (!cat) notFound();

  const isOwner = session?.userId === cat.owner_id;
  const publicPhoto = cat.photo_url;

  let viewerCat = null;
  let myActiveCats = [];
  if (session && !isOwner) {
    const { data: myCats } = await supabase
      .from("cats")
      .select("*")
      .eq("owner_id", session.userId)
      .eq("is_active", true)
      .order("created_at", { ascending: true });
    myActiveCats = myCats ?? [];
    viewerCat = myActiveCats[0] ?? null;
  }

  const match = viewerCat ? computeMatchScore(viewerCat, cat) : null;
  const age = cat.birth_date ? await calculateAge(cat.birth_date) : null;
  const canRequest =
    session &&
    !isOwner &&
    cat.vaccination_status === "verified" &&
    cat.is_active &&
    myActiveCats.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {session ? (
        <Navbar email={session.email} userId={session.userId} />
      ) : (
        <header className="border-b border-border bg-surface/95">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
            <Link
              href="/"
              className="flex items-center gap-2 font-serif text-base font-semibold tracking-tight text-ink"
            >
              <span className="grid h-7 w-7 place-items-center rounded-md bg-ink text-surface">
                <CatMarkIcon className="h-4 w-4" />
              </span>
              <span className="hidden sm:inline">BreedLink</span>
            </Link>
            <Link href="/login" className="text-sm font-medium text-accent-hover hover:underline">
              Log in to send a match request
            </Link>
          </div>
        </header>
      )}

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-8">
        <Link
          href={isOwner ? "/dashboard" : "/discover"}
          className="mb-4 inline-block text-sm font-medium text-accent-hover hover:underline"
        >
          ← Back
        </Link>

        <div className="grid gap-8 rounded-lg border border-border bg-surface p-6 sm:grid-cols-[260px_1fr] sm:p-8">
          <div>
            <div className="relative aspect-square overflow-hidden rounded-lg bg-surface-alt">
              {publicPhoto ? (
                <Image src={publicPhoto} alt={cat.name} fill sizes="260px" className="object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-2">
                  <CatIcon className="h-10 w-10" />
                </div>
              )}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <VerificationBadge status={cat.vaccination_status} />
              {!cat.is_active ? (
                <span className="rounded-md bg-chip px-2 py-0.5 text-xs font-medium text-muted">
                  Inactive
                </span>
              ) : null}
            </div>
          </div>

          <div>
            <h1 className="font-serif text-3xl font-medium tracking-tight text-ink">{cat.name}</h1>
            <p className="mt-1.5 text-sm text-muted">
              {cat.breed} · {cat.sex === "male" ? "Male" : "Female"}
              {age ? ` · ${age}` : ""}
            </p>
            <p className="mt-0.5 text-sm text-muted">
              {cat.city}, {cat.state}
            </p>

            {cat.description ? (
              <p className="mt-4 whitespace-pre-line text-sm leading-6 text-muted">{cat.description}</p>
            ) : null}

            {match ? (
              <div className="mt-5 rounded-md border border-accent/30 bg-accent-soft p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-ink">
                    Compatibility with {viewerCat!.name}
                  </span>
                  <span className="font-medium text-accent-hover">{match.score}%</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-surface">
                  <div className="h-1.5 rounded-full bg-accent" style={{ width: `${match.score}%` }} />
                </div>
                {match.reasons.length > 0 ? (
                  <p className="mt-2 text-xs leading-5 text-muted">{match.reasons.join(" · ")}</p>
                ) : (
                  <p className="mt-2 text-xs leading-5 text-muted">
                    Different breed and location — a lower, but still possible, match.
                  </p>
                )}
              </div>
            ) : null}

            {canRequest ? (
              <div className="mt-5">
                <MatchRequestForm toCatId={cat.id} myCats={myActiveCats} />
              </div>
            ) : null}

            {session && !isOwner && !canRequest && myActiveCats.length === 0 ? (
              <p className="mt-5 rounded-md border border-warning/25 bg-warning-bg px-3 py-2 text-sm text-warning">
                Add one of your cats to send a match request.{" "}
                <Link href="/cats/new" className="font-medium underline">
                  Add a cat
                </Link>
              </p>
            ) : null}

            {isOwner ? (
              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-4">
                <Link
                  href={`/cats/${cat.id}/edit`}
                  className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Edit profile
                </Link>
                {cat.is_active ? (
                  <form action={deactivateCatAction}>
                    <input type="hidden" name="cat_id" value={cat.id} />
                    <button
                      type="submit"
                      className="rounded-md border border-danger/30 bg-surface px-4 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      Deactivate
                    </button>
                  </form>
                ) : null}
                <DeleteCatButton
                  catId={cat.id}
                  catName={cat.name}
                  className="rounded-md border border-danger/30 bg-surface px-4 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                />
                <p className="text-xs text-muted-2">
                  {cat.vaccination_status === "pending"
                    ? "Waiting for admin verification — hidden from Discover."
                    : cat.vaccination_status === "rejected"
                      ? "Certificate rejected — upload a new one via Edit."
                      : "Verified and visible in Discover."}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </main>

    </div>
  );
}
