import Image from "next/image";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { VerificationBadge } from "@/components/status-badge";
import { CatMarkIcon } from "@/components/icons";

export const instant = false;

type VerificationsPageProps = {
  searchParams: Promise<{ status?: string; reviewed?: string }>;
};

const FILTERS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
];

export default async function AdminVerificationsPage({ searchParams }: VerificationsPageProps) {
  await requireAdmin();
  const params = await searchParams;
  const status = FILTERS.some((f) => f.value === params.status && f.value !== "")
    ? params.status!
    : "pending";
  const reviewed =
    params.reviewed === "verified" ? "verified" : params.reviewed === "rejected" ? "rejected" : null;

  const supabase = await createClient();

  let query = supabase
    .from("cats")
    .select("id, name, breed, sex, city, state, photo_url, vaccination_status, is_active, created_at, owner_id")
    .order("created_at", { ascending: true });

  if (status === "pending") query = query.eq("vaccination_status", "pending").eq("is_active", true);
  else query = query.eq("vaccination_status", status);

  const { data: cats } = await query;
  const ownerIds = [...new Set((cats ?? []).map((cat) => cat.owner_id))];
  const { data: owners } = ownerIds.length
    ? await supabase.from("profiles").select("id, full_name, university").in("id", ownerIds)
    : { data: [] as never[] };
  const ownerMap = new Map((owners ?? []).map((owner) => [owner.id, owner]));

  const list = cats ?? [];

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">Verification queue</h1>
        <p className="mt-0.5 text-sm text-muted">
          Review each vaccination certificate. Verified cats become visible in Discover.
        </p>
      </div>

      {reviewed ? (
        <p
          role="status"
          className={`mb-4 rounded-md border px-4 py-2.5 text-sm ${
            reviewed === "verified"
              ? "border-success/30 bg-success-bg text-success"
              : "border-danger/30 bg-danger-bg text-danger"
          }`}
        >
          Certificate {reviewed === "verified" ? "verified" : "rejected"} — the cat has left the pending queue.
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap gap-1 rounded-md bg-surface-alt p-1">
        {FILTERS.map((filter) => (
          <Link
            key={filter.value}
            href={filter.value ? `/admin/verifications?status=${filter.value}` : "/admin/verifications"}
            aria-current={status === filter.value || (!filter.value && status === "pending") ? "page" : undefined}
            className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
              status === filter.value || (!filter.value && status === "pending")
                ? "bg-surface text-ink"
                : "text-muted hover:text-ink"
            }`}
          >
            {filter.label}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
          <h3 className="text-base font-medium text-ink">
            {status === "pending" ? "Queue is empty" : `No ${status} records`}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {status === "pending"
              ? "No pending certificates right now. New uploads appear here as owners submit them."
              : `There are no cats with ${status} certificates.`}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-alt/50 text-xs font-medium uppercase tracking-[0.08em] text-muted">
                <th className="px-4 py-3">Cat</th>
                <th className="hidden px-4 py-3 md:table-cell">Breed · Sex</th>
                <th className="hidden px-4 py-3 lg:table-cell">Owner</th>
                <th className="hidden px-4 py-3 lg:table-cell">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.map((cat) => {
                const owner = ownerMap.get(cat.owner_id);
                return (
                  <tr key={cat.id} className="transition-colors hover:bg-surface-alt/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-surface-alt">
                          {cat.photo_url ? (
                            <Image
                              src={cat.photo_url}
                              alt={cat.name}
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-muted-2">
                              <CatMarkIcon className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <span className="font-medium text-ink">{cat.name}</span>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-muted md:table-cell">
                      {cat.breed} · {cat.sex === "male" ? "M" : "F"}
                    </td>
                    <td className="hidden px-4 py-3 lg:table-cell">
                      <span className="text-ink">{owner?.full_name ?? "—"}</span>
                      {owner?.university ? (
                        <span className="block text-xs text-muted">{owner.university}</span>
                      ) : null}
                    </td>
                    <td className="hidden px-4 py-3 text-muted lg:table-cell">
                      {cat.city}, {cat.state}
                    </td>
                    <td className="px-4 py-3">
                      <VerificationBadge status={cat.vaccination_status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/verifications/${cat.id}`}
                        className="rounded-md border border-accent/40 px-3 py-1.5 text-xs font-medium text-accent-hover transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
