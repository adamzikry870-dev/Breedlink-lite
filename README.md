# BreedLink Lite

Find a vaccination-verified, breed-compatible mate for your cat.

BreedLink Lite is a web app built for **ILMUcode: Jom Bina Build Week**. Cat owners create a profile, upload a vaccination certificate, browse verified matches, and send a match request. An admin verifies every certificate before a cat appears in Discover.

> BreedLink Lite is a new web implementation built during ILMUcode: Jom Bina Build Week. The problem and domain research come from the team's 2026 diploma FYP, BreedLink. This repository contains new code written during the hackathon.

## What's inside

- **Auth** — email/password signup, login, logout, and an onboarding step (full name, phone).
- **Cat profiles** — name, breed, sex, birth date, city, state, description, photo, and a vaccination certificate uploaded to Supabase Storage.
- **Verification** — new cats start as `pending`; only admin-verified cats appear in Discover.
- **Discover** — browse verified cats, filter by breed, sex, and state, and see a compatibility score with a short explanation.
- **Match requests** — send a message with your cat, the recipient accepts or declines; contact details are revealed only after acceptance through a security-definer RPC.
- **Admin queue** — pending certificates with 5-minute signed URLs, verify or reject.

## Stack

- Next.js 16 (App Router) + TypeScript
- Tailwind CSS 4
- Supabase (Postgres, Auth, Storage)
- Vercel

## Getting started

Requirements: Node.js 20+ and npm.

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase values (below)
npm run dev
```

Open <http://localhost:3000>.

### Environment variables

`.env.local` needs three variables:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-secret-key   # local seed only, never committed or deployed
```

All three values are in Supabase → your project → **Project Settings → API**. `SUPABASE_SERVICE_ROLE_KEY` is only used by the local seed script — never add it to Vercel or any client bundle.

### Database migration

Apply `supabase/migrations/0001_init.sql` to your Supabase project once:

1. Open the [Supabase dashboard](https://supabase.com/dashboard) → your project.
2. Go to **SQL Editor → New query**.
3. Paste the full contents of `supabase/migrations/0001_init.sql` and click **Run**.

The migration creates the `profiles`, `cats`, and `match_requests` tables, all RLS policies, the auto-profile trigger, the `get_match_contact` RPC, and the `cat-photos` / `vaccination-certs` storage buckets.

### Auth settings

For the demo, disable email confirmation so judges can log in immediately: dashboard → **Authentication → Sign In / Providers** → turn off **Confirm email** → **Save changes**.

### Seed demo data

```bash
npm run seed
```

This creates 5 accounts, 12 cats (10 verified, 2 pending for the admin queue), and 3 match requests (pending, accepted, declined). Re-running it replaces the previous seed data.

## Demo accounts

Created by the seed script:

| Role | Email | Password |
|---|---|---|
| Judge | `judge@breedlink.example.com` | `Judge1234!` |
| Admin | `admin@breedlink.example.com` | `Admin1234!` |
| Owner (Aisyah) | `aisyah@breedlink.example.com` | `Demo1234!` |
| Owner (Mei) | `mei@breedlink.example.com` | `Demo1234!` |
| Owner (Farid) | `farid@breedlink.example.com` | `Demo1234!` |

## The judge demo flow

1. Log in as **judge@breedlink.example.com** and finish onboarding (any values work).
2. Add a cat: **My Cats → + Add cat** — fill the form and upload any image/PDF as the vaccination certificate.
3. The cat appears as **Pending** — log out, log in as **admin@breedlink.example.com**, open **Verify** in the navbar, view the certificate, and click **Verify**.
4. Log back in as the judge: the cat is now verified; open **Discover**, filter, and open a cat to see the compatibility score.
5. Click **Send match request**, pick your cat, write a message.
6. Log in as the cat's owner (e.g. `mei@breedlink.example.com`), open **Requests**, and **Accept**.
7. Both owners now see each other's name, phone, and email — contact details appear only after acceptance.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the local dev server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run lint` | Lint the project |
| `npm run seed` | Reset and seed demo data (needs `SUPABASE_SERVICE_ROLE_KEY`) |

## Project structure

```text
app/                    Next.js routes and pages
  login/ onboarding/ dashboard/ discover/ requests/
  cats/new cats/[id] cats/[id]/edit/ admin/verifications/
  auth/callback/        Supabase auth code exchange
components/             navbar, cat card/form, request card, badges, empty states
lib/supabase/           Browser and server Supabase clients
lib/auth/               Server actions and route guards
lib/cats/ lib/requests/ lib/admin/   Domain server actions
lib/match-score.ts      Compatibility score formula
lib/types.ts            Shared database types
proxy.ts                Session refresh + route protection (Next 16 proxy)
supabase/migrations/    SQL schema and RLS policies
scripts/seed.ts         Demo seed script
public/cats/            Local placeholder photos (demo never depends on an image host)
docs/PLAN.md            Full build plan and submission checklist
docs/ILMUCODE_LOG.md    ILMUcode usage log
```

## Security model

- RLS is enabled on every table; policies are in the migration.
- Owners can read/update/delete only their own cats; everyone else sees only active, verified cats.
- Only admins can change `vaccination_status`, `reviewed_by`, or `reviewed_at` (enforced by a trigger).
- Match requests are visible only to the two owners involved and admins.
- Contact details are returned only for accepted requests, via the `get_match_contact` security-definer RPC.
- Certificates live in a private bucket; admins access them through short-lived signed URLs.
- The service role key appears only in the local seed script.

## Deployment (Vercel)

1. Push this repository to GitHub.
2. In Vercel, **Add New → Project** and import the repo.
3. Add environment variables (Production **and** Preview): `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Do **not** add the service role key.
4. Deploy.
5. In Supabase → **Authentication → URL Configuration**: set **Site URL** to your Vercel URL and add it to **Redirect URLs**.
6. Smoke test in an incognito window: landing page, judge login, Discover, request → accept → contact reveal, admin queue.

## Compliance note

This repository is a new web implementation written during Build Week. The problem and domain research come from the team's 2026 diploma final-year project, BreedLink. The submitted build is not a copy of the old React Native codebase.

The substantive build is done with ILMUcode as required by the hackathon terms. The M0 repository scaffold was prepared before opening the project in ILMUcode; see [`docs/ILMUCODE_LOG.md`](docs/ILMUCODE_LOG.md).

## Submission

See [`docs/PLAN.md`](docs/PLAN.md) for the full 45-hour schedule, submission form copy, demo video script, and final checklist.
