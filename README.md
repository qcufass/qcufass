# QCU F.A.S.S

Faculty Academic Scheduling System for Quezon City University — one board for every class.

Professors publish the weekly timetable per section; enrolled students see it live, comment, follow a month calendar, and get inbox + web-push notifications whenever something is published.

## What's inside

- **Separate sign-up / sign-in pages** for students, faculty and the registrar (admin), each portal locked to its role.
- **Section boards** with a professor-editable week grid (recurring weekly slots and one-off dated classes), month calendar, announcements and comment threads. Students get a read-only view.
- **Google-Classroom-style join codes** — generated only by professors (server-side, 6 chars, no `0/O/1/I`), students join with a code.
- **Notifications** — realtime inbox row + optional web push (VAPID / service worker).
- **Registrar console** — list accounts, change roles, suspend/reinstate.
- Editorial QCU design (paper / navy / gold, Instrument Serif + Inter Tight), photo hero, PWA manifest.

## Stack

Next.js 15 (App Router, Server Actions) · React 19 · Tailwind CSS v4 · Supabase (Postgres + Auth + Realtime) with **RLS-first authorization** · `web-push`.

## Requirements

- **Node 22 LTS** (or 20.19.x / ≥24). Do **not** use Node 23.x: its V8 build breaks `Buffer.from(hex, "hex")` during webpack code generation and `next build` fails with `Unexpected end of JSON input`. `.nvmrc` is included.
- A Supabase project.
- VAPID keys for web push.

## Setup

1. **Install**

   ```bash
   npm install
   ```

2. **Create the database**

   Open your Supabase project → **SQL Editor** → paste and run, in order:

   1. [`supabase/migrations/20261201000000_init.sql`](supabase/migrations/20261201000000_init.sql) — schema, RLS policies, RPCs, triggers.
   2. [`supabase/migrations/20261201000100_grants.sql`](supabase/migrations/20261201000100_grants.sql) — table privileges for `anon` / `authenticated` / `service_role`.

   The grants file matters: RLS filters *rows*, but without GRANTs the API roles cannot touch the tables at all (every request would fail with `42501 permission denied`). It also re-asserts that `profiles` has no table-level UPDATE — only the self-service columns are writable.

3. **Auth settings** (Supabase → Authentication → Providers → Email)

   - Keep Email enabled.
   - For production: keep "Confirm email" **on** and configure SMTP.
   - For quick local testing you may turn "Confirm email" **off** — anything that can type an address can then sign up, so do not ship it that way.
   - Authentication → URL Configuration: add your site URL and `http://localhost:3000` as redirect URLs; add `…/auth/callback` too.

4. **Environment**

   Copy `.env.example` to `.env.local` and fill:

   | Variable | Where to get it |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (anon/public) |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | `npx web-push generate-vapid-keys` |
   | `VAPID_PRIVATE_KEY` | same command — server only, never expose |
   | `VAPID_SUBJECT` | `mailto:` contact, e.g. `mailto:registrar@qcu.edu.ph` |
   | `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, your domain in prod |
   | `SUPABASE_SERVICE_ROLE_KEY` *(optional)* | Supabase → API. Only used to prune dead push endpoints; leave unset to stay purely RLS-based |

5. **Run**

   ```bash
   npm run dev
   ```

6. **First admin**

   Sign up at `/login/admin` with the invite code from the migration (`QCU-FASS-ADMIN-2026`). **Rotate it immediately**:

   ```sql
   update public.private_settings set value = 'a-long-random-secret' where key = 'admin_invite_code';
   ```

   Then create sections at `/teach/new`; the join code appears on the section board for students to enter on their dashboard.

## Scripts

```bash
npm run dev     # dev server
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint
npx tsc --noEmit
```

## Deploying

- Build and run on a supported Node version (Vercel: set Node 22).
- Web push and service workers require **HTTPS** (localhost is exempt). On iOS, push works once the site is added to the home screen.
- Set the same environment variables in the hosting provider; set `NEXT_PUBLIC_SITE_URL` to the public origin so confirmation emails point back correctly.

## Security

The authorization model, what is deliberately open, and the known gaps are documented in [`SECURITY.md`](SECURITY.md). Read it before opening the system to real students — especially the note on professor self-registration.
