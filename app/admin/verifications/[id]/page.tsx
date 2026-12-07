import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { calculateAge } from "@/lib/cat-utils";
import { reviewCertificateAction } from "@/lib/admin/actions";
import { VerificationBadge } from "@/components/status-badge";
import { CatMarkIcon, DownloadIcon, ExternalLinkIcon, ZoomInIcon, ZoomOutIcon } from "@/components/icons";
import "./certificate-viewer.css";
import "./certificate-viewer";

export const instant = false;

type VerificationDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function VerificationDetailPage({ params }: VerificationDetailPageProps) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();

  const { data: cat } = await supabase.from("cats").select("*").eq("id", id).single();
  if (!cat) notFound();

  const { data: owner } = await supabase
    .from("profiles")
    .select("id, full_name, phone, created_at")
    .eq("id", cat.owner_id)
    .single();

  // Certificates live in a private bucket — generate a 5-minute signed URL.
  let certUrl: string | null = null;
  if (cat.vaccination_cert_url) {
    const { data } = await supabase.storage
      .from("vaccination-certs")
      .createSignedUrl(cat.vaccination_cert_url, 300);
    certUrl = data?.signedUrl ?? null;
  }

  const isImage = certUrl && /\.(jpe?g|png|webp)$/i.test(cat.vaccination_cert_url ?? "");
  const isPending = cat.vaccination_status === "pending";
  const age = cat.birth_date ? await calculateAge(cat.birth_date) : null;

  return (
    <div>
      <Link
        href="/admin/verifications"
        className="mb-4 inline-block text-sm font-medium text-accent-hover hover:underline"
      >
        ← Back to queue
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">{cat.name}</h1>
          <p className="mt-0.5 text-sm text-muted">
            Vaccination certificate review
          </p>
        </div>
        <div className="flex items-center gap-2">
          <VerificationBadge status={cat.vaccination_status} />
          <Link
            href={`/admin/cats/${cat.id}/edit`}
            className="rounded-md border border-border-strong px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-accent hover:text-ink"
          >
            Edit profile
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        {/* LEFT — cat and owner information */}
        <section className="rounded-lg border border-border bg-surface">
          <h2 className="border-b border-border px-4 py-3 text-sm font-medium text-ink">
            Cat profile
          </h2>
          <div className="flex gap-4 px-4 py-4">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md bg-surface-alt">
              {cat.photo_url ? (
                <Image src={cat.photo_url} alt={cat.name} fill sizes="96px" className="object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-2">
                  <CatMarkIcon className="h-7 w-7" />
                </div>
              )}
            </div>
            <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <dt className="text-xs text-muted">Breed</dt>
                <dd className="text-ink">{cat.breed}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Sex</dt>
                <dd className="text-ink">{cat.sex === "male" ? "Male" : "Female"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Age</dt>
                <dd className="text-ink">{age ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Location</dt>
                <dd className="text-ink">{cat.city}, {cat.state}</dd>
              </div>
            </dl>
          </div>
          {cat.description ? (
            <p className="border-t border-border px-4 py-3 text-sm leading-6 text-muted">
              {cat.description}
            </p>
          ) : null}
          <div className="border-t border-border px-4 py-3">
            <h3 className="text-xs font-medium uppercase tracking-[0.08em] text-muted">Owner</h3>
            <p className="mt-1.5 text-sm font-medium text-ink">{owner?.full_name ?? "Unknown"}</p>
            <p className="mt-1 text-xs text-muted-2">
              Member since{" "}
              {owner
                ? new Date(owner.created_at).toLocaleDateString("en-MY", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : "—"}
            </p>
          </div>
          <div className="border-t border-border px-4 py-3 text-xs text-muted-2">
            Submitted{" "}
            {new Date(cat.created_at).toLocaleDateString("en-MY", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </div>
        </section>

        {/* RIGHT — certificate and actions */}
        <section className="space-y-4">
          <div className="rounded-lg border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-medium text-ink">Vaccination certificate</h2>
              {certUrl ? (
                <div className="flex items-center gap-2">
                  <a
                    href={certUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-border-strong px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:border-accent hover:text-ink"
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    Open original
                  </a>
                </div>
              ) : null}
            </div>

            {certUrl ? (
              isImage ? (
                <div className="certificate-viewer" data-src={certUrl}>
                  <div className="certificate-viewer-toolbar">
                    <button type="button" data-action="zoom-out" aria-label="Zoom out certificate">
                      <ZoomOutIcon className="h-4 w-4" />
                    </button>
                    <span className="certificate-viewer-zoom" data-zoom-label>100%</span>
                    <button type="button" data-action="zoom-in" aria-label="Zoom in certificate">
                      <ZoomInIcon className="h-4 w-4" />
                    </button>
                    <a
                      href={certUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="certificate-viewer-original"
                    >
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                      Original
                    </a>
                  </div>
                  <div className="certificate-viewer-viewport">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={certUrl} alt={`Vaccination certificate for ${cat.name}`} data-certificate-image />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center px-4 py-10 text-center">
                  <p className="text-sm text-muted">
                    This certificate is a PDF document.
                  </p>
                  <a
                    href={certUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-accent/40 px-4 py-2 text-sm font-medium text-accent-hover transition-colors hover:bg-accent-soft"
                  >
                    <ExternalLinkIcon />
                    Open certificate PDF
                  </a>
                  <p className="mt-2 text-xs text-muted-2">
                    Link valid for 5 minutes.
                  </p>
                </div>
              )
            ) : (
              <div className="flex flex-col items-center px-4 py-10 text-center">
                <p className="text-sm text-muted">No certificate on file.</p>
                <p className="mt-1 text-xs text-muted-2">
                  The owner has not uploaded a vaccination certificate yet.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-border bg-surface p-4">
            <h2 className="text-sm font-medium text-ink">Decision</h2>
            <p className="mt-1 text-xs text-muted">
              {isPending
                ? "Verifying makes this cat visible in Discover. Rejecting keeps it hidden until the owner uploads a new certificate."
                : `This certificate was already ${cat.vaccination_status}.`}
            </p>
            <div className="mt-3 flex gap-2">
              <form action={reviewCertificateAction}>
                <input type="hidden" name="cat_id" value={cat.id} />
                <input type="hidden" name="decision" value="verified" />
                <button
                  type="submit"
                  className="rounded-md bg-success px-5 py-2 text-sm font-medium text-white transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Verify
                </button>
              </form>
              <form action={reviewCertificateAction}>
                <input type="hidden" name="cat_id" value={cat.id} />
                <input type="hidden" name="decision" value="rejected" />
                <button
                  type="submit"
                  className="rounded-md border border-danger/30 bg-surface px-5 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Reject
                </button>
              </form>
            </div>
            <p className="mt-2 text-xs text-muted-2">
              Signed URLs expire after 5 minutes; decisions use the existing server action.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
