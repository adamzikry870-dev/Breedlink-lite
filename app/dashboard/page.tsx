import Image from "next/image";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { EmptyState } from "@/components/empty-state";
import { VerificationBadge, RequestBadge } from "@/components/status-badge";
import { requireProfile } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { CatIcon } from "@/components/icons";
import { DeleteCatButton } from "@/components/delete-cat-button";

export const instant = false;

export default async function DashboardPage() {
  const session = await requireProfile();
  const supabase = await createClient();

  const [{ data: cats }, { data: requests }] = await Promise.all([
    supabase.from("cats").select("*").eq("owner_id", session.userId).order("created_at", { ascending: false }),
    supabase
      .from("match_requests")
      .select("id, from_cat_id, to_cat_id, status, created_at, message")
      .or(`from_owner_id.eq.${session.userId},to_owner_id.eq.${session.userId}`)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar email={session.email} userId={session.userId} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">My cats</h1>
            <p className="mt-0.5 text-sm text-muted">
              Only vaccination-verified cats appear in Discover.
            </p>
          </div>
          <Link
            href="/cats/new"
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            + Add cat
          </Link>
        </div>

        {cats && cats.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cats.map((cat) => (
              <div
                key={cat.id}
                className="group relative overflow-hidden rounded-lg border border-border bg-surface shadow-[0_2px_10px_rgba(48,40,32,0.04)] transition-colors hover:border-accent/50"
              >
                <Link
                  href={`/cats/${cat.id}`}
                  className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <div className="relative aspect-[4/3] bg-surface-alt">
                    {cat.photo_url ? (
                      <Image
                        src={cat.photo_url}
                        alt={cat.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-2">
                        <CatIcon className="h-8 w-8" />
                      </div>
                    )}
                    <div className="absolute right-2 top-2">
                      <VerificationBadge status={cat.vaccination_status} />
                    </div>
                  </div>
                  <div className="p-4">
                    <h2 className="font-serif text-lg font-medium text-ink group-hover:underline">{cat.name}</h2>
                    <p className="mt-0.5 text-sm text-muted">
                      {cat.breed} · {cat.sex === "male" ? "Male" : "Female"}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {cat.city}, {cat.state}
                    </p>
                    {cat.vaccination_status === "rejected" ? (
                      <p className="mt-2 text-xs text-danger">
                        Certificate was rejected — edit the cat to upload a new one.
                      </p>
                    ) : null}
                  </div>
                </Link>
                <div className="absolute bottom-2 right-2">
                  <DeleteCatButton
                    catId={cat.id}
                    catName={cat.name}
                    label="Delete"
                    className="rounded-md border border-danger/30 bg-surface px-2.5 py-1 text-xs font-medium text-danger shadow-sm transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No cats yet"
            description="Create your first cat profile and upload a vaccination certificate to start matching."
            href="/cats/new"
            ctaLabel="Add your cat"
          />
        )}

        <h2 className="mb-3 mt-12 font-serif text-lg font-medium tracking-tight text-ink">Recent requests</h2>
        {requests && requests.length > 0 ? (
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {requests.map((request) => (
              <Link
                key={request.id}
                href="/requests"
                className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-alt"
              >
                <p className="line-clamp-1 text-sm text-ink">
                  {request.message || "Match request"}
                </p>
                <RequestBadge status={request.status} />
              </Link>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border-strong bg-surface px-4 py-8 text-center text-sm text-muted">
            No match requests yet.{" "}
            <Link href="/discover" className="font-medium text-accent-hover underline">
              Browse Discover
            </Link>{" "}
            to find a match for your cat.
          </p>
        )}
      </main>

    </div>
  );
}
