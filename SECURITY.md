# Security review — QCU F.A.S.S

This document is the threat model for the scheduling system: what protects what, what is intentionally open, and what you must do before real students use it.

The short version: **Postgres RLS is the authorization boundary.** The Next.js middleware only keeps signed-out visitors off the app shell; every read and write is checked again by the database against the signed-in user's JWT. The anon key is public by design — assume anyone can call the REST/Realtime APIs directly and try to skip the UI.

## Enforced controls

Role and identity
- `profiles.role` is set once, by the `handle_new_user` trigger. The client can only ever ask for `student` or `professor`; `admin` additionally requires a match against the invite secret stored in `private_settings`, which is revoked from `anon`/`authenticated`.
- Self-service profile edits are column-limited (`revoke update on profiles` + `grant update (full_name, student_no, employee_no, department)`), so nobody can set their own `role` or clear `is_suspended` through a crafted update.
- Every privileged RPC (`admin_list_users`, `admin_set_role`, `admin_set_suspended`) re-checks `is_admin()` inside the function body; admins cannot change their own role or suspend themselves.
- Suspension is honored by `is_admin()` / `is_professor()` and by `guard_suspended_writes` triggers on schedule entries, announcements and comments.

Sections and content
- Every class mutation goes through RLS `owns_class(class_id)`; students hold no insert/update/delete policies on classes, schedule entries or announcements.
- Students only see `is_published` entries and announcements; drafts stay visible to the owning professor and admins.
- Comments are checked against the class of their parent entry/announcement at insert time (one target enforced by `comment_one_target`), and only class members can read them.
- Classes cannot be enumerated: `classes_select` exposes a class only to its professor, its members, and admins. Sections are reached by code, not by listing.

Joining
- `class_members` can only be written by the class professor through RLS; students become members exclusively via the `join_class_by_code` RPC (SECURITY DEFINER), which:
  - requires a signed-in user,
  - throttles to 8 attempts per 10 minutes per account using the server-only `join_attempts` table,
  - returns the same "not found" error for unknown and archived codes (no existence oracle),
  - never lets codes be chosen by the client (`set_class_code` trigger generates them).
- Codes are 6 characters from a 32-symbol alphabet (≈ 1.07 × 10⁹ combinations); at the throttle limit that is far beyond practical brute force, per account.

Notifications and push
- There is no insert policy on `notifications`; they are created only by `notify_class_members`, which raises unless the caller owns the class, and only fans out to `approved` members.
- Users can read/update/delete only their own notification rows; the realtime subscription is opened with the user's JWT.
- `push_subscriptions` rows are scoped to `user_id = auth.uid()` for every operation. The client upserts with `onConflict: endpoint`; if an endpoint already belongs to another account the conflicting UPDATE fails its RLS check, so subscriptions cannot be stolen — only the boolean "this endpoint exists" leaks.
- VAPID private key lives only in server env and is used by `src/lib/push.ts` from server actions.

Platform
- `middleware.ts` refreshes the session and redirects signed-out users, but is treated as cosmetic: deleting it would not open any data.
- `/auth/callback` only follows same-site paths for `next` (rejects `//` and `/\`), so it is not an open redirect.
- No `dangerouslySetInnerHTML`/`innerHTML` anywhere; all user content renders through React escaping.
- Mutations are Server Actions, which Next.js protects with its action-id + Origin checks; the Supabase SSR client stores the session in `httpOnly`-less but same-site cookies managed by `@supabase/ssr` — ship over HTTPS only.
- `SUPABASE_SERVICE_ROLE_KEY` is optional and, when set, is used solely inside a server action to prune dead push endpoints with manual endpoint matching. If you never set it, the app has no RLS-bypassing credential anywhere.

## Known gaps and what to do about them

1. **Professor self-registration is unverified (HIGH, product decision).** Anyone who signs up can pick "professor" and create sections. There is no school-domain or employee-number verification. Before going live pick one:
   - restrict the professor portal to `@qcu.edu.ph` addresses (Supabase Auth hook or a trigger check on `new.email`), and/or
   - make new professors start `suspended`/`pending` and have the registrar approve them in `/admin`.

2. **Committed admin invite code (HIGH).** The migration seeds `QCU-FASS-ADMIN-2026`. Rotate `private_settings.admin_invite_code` before anyone else can read this repo, and never reuse it after that.

3. **Suspension coverage is incomplete (MEDIUM).** Suspended users are blocked from content writes and are not treated as professors/admins, but they can still delete or rename sections they already own, and a suspended student can still join sections with a code. If suspension must be a hard lock, extend `guard_suspended_writes` to `classes`, `class_members` and `push_subscriptions`, or add an `is_active()` check to `owns_class`.

4. **Removal is not a ban (MEDIUM, product decision).** When a professor "removes" a student, `join_class_by_code` will happily re-approve them if they still know the code (`on conflict … do update set status = 'approved'`). Treat removal as a nudge, not an access control; if it must block re-entry, stop upserting `removed` rows or add a `blocked` state and check it in the RPC.

5. **Codes are a shared secret (LOW, by design).** Anyone holding the code joins — same model as Google Classroom. Don't post codes publicly. Codes never expire; rotating a code is currently not implemented (would need a professor-facing "regenerate" action).

6. **Signup side channels (LOW).** `signUp` surfaces "email already registered" by checking `identities`, which enables account enumeration. This was chosen for usability; if that matters, show a generic "check your email" message instead. Signup rate limiting is delegated to Supabase Auth — configure its rate limits and SMTP.

7. **Professor directory (LOW).** All signed-in users can read every professor profile (name, employee no., department) because `profiles_select` allows `role = 'professor'`. Emails are only exposed to admins (via `admin_list_users`). Acceptable for an internal tool; tighten if department data is sensitive.

8. **Notification spam (LOW).** A professor can publish/notify their own sections without throttling, which fans out push. Add a per-class or per-minute cap if this becomes an issue.

9. **No audit trail (LOW).** Role changes, suspensions and section deletions are not logged. For a registrar tool, add an `audit_events` table (append-only, insert-only via SECURITY DEFINER) before production if accountability matters.

10. **Draft comments (LOW).** Students can read comments that were created while an entry/announcement was published, even after it is unpublished (`comments_select` is class-wide). They cannot create new ones on drafts. Fine unless unpublished material must disappear entirely.

11. **Realtime rows depend on RLS.** Supabase enforces RLS for `postgres_changes` subscriptions using the subscriber's token; that is why the client always subscribes through the user's Supabase session. Do not switch to broadcast channels with table data.

## Production checklist

- [ ] Rotate `admin_invite_code`; enable SMTP and email confirmation.
- [ ] Decide the professor-verification policy (gap #1) — domain restriction or registrar approval.
- [ ] Node 22 LTS on build and runtime (Node 23 breaks the build; see README).
- [ ] HTTPS in front of the app (push, service worker, cookies).
- [ ] Set Supabase Auth rate limits and review password policy.
- [ ] Keep `.env.local` out of git; `.env.example` is the committed template.
- [ ] Regenerate VAPID keys per environment; the private key never leaves the server.
- [ ] Re-run this review after adding any new table: default to RLS enabled with no policies, then add the narrowest policy that works.
