import { redirect } from "next/navigation";
import { saveOnboarding } from "@/lib/auth/actions";
import { getSession } from "@/lib/auth/guards";
import { CatMarkIcon } from "@/components/icons";

type OnboardingPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export const instant = false;

const inputClass =
  "w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted-2 focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

const labelClass = "mb-1 block text-sm font-medium text-ink";

export default async function OnboardingPage({ searchParams }: OnboardingPageProps) {
  const session = await getSession();
  if (!session) redirect("/login");

  const params = await searchParams;
  const existing = session.profile ?? undefined;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 grid h-9 w-9 place-items-center rounded-md bg-ink text-surface">
            <CatMarkIcon className="h-5 w-5" />
          </span>
          <h1 className="font-serif text-xl font-medium tracking-tight text-ink">Welcome to BreedLink</h1>
          <p className="mt-1 text-sm text-muted">
            Tell owners who you are — contact details are only shared after an accepted match.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface p-6 sm:p-8">
          {params.error ? (
            <p
              role="alert"
              className="mb-4 rounded-md border border-danger/20 bg-danger-bg px-3 py-2 text-sm text-danger"
            >
              {params.error}
            </p>
          ) : null}

          <form action={saveOnboarding} className="space-y-4">
            <div>
              <label htmlFor="full_name" className={labelClass}>
                Full name
              </label>
              <input
                id="full_name"
                name="full_name"
                type="text"
                required
                defaultValue={existing?.full_name ?? ""}
                autoComplete="name"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="phone" className={labelClass}>
                Phone number
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                required
                defaultValue={existing?.phone ?? ""}
                placeholder="+60 12-345 6789"
                autoComplete="tel"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-muted-2">
                Shared with the other owner only after they accept a match.
              </p>
            </div>
            <button
              type="submit"
              className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Save and continue
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
