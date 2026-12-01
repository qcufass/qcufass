-- ============================================================================
-- QCU F.A.S.S  ·  Table privileges for the API roles
--
-- Row Level Security decides *which rows* a user may touch; GRANT decides
-- whether the role can touch the table at all. Supabase's dashboard gives
-- anon/authenticated broad grants by default, but migrations applied through
-- the Management API can run under a role whose default privileges differ, so
-- both are stated here explicitly. RLS policies remain the security boundary.
--
-- Run after 20261201000000_init.sql.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- anon is never used directly by the app; strip every table privilege.
revoke all on
  public.profiles,
  public.classes,
  public.class_members,
  public.schedule_entries,
  public.announcements,
  public.comments,
  public.notifications,
  public.push_subscriptions
from anon;

-- private_settings and join_attempts stay server-only (already revoked from
-- anon/authenticated in the init migration); restate for fresh installs.
revoke all on public.private_settings, public.join_attempts from anon, authenticated;
revoke all on sequence public.join_attempts_id_seq from anon, authenticated;

-- authenticated: privileges mirror the RLS policies. Note that profiles has no
-- table-level UPDATE grant — only the four self-service columns are writable.
grant select on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, student_no, employee_no, department) on public.profiles to authenticated;

grant select, insert, update, delete on
  public.classes,
  public.class_members,
  public.schedule_entries,
  public.announcements,
  public.comments,
  public.push_subscriptions
to authenticated;

-- notifications are written only by notify_class_members (SECURITY DEFINER);
-- users may read, mark read and delete their own rows.
grant select, update, delete on public.notifications to authenticated;

-- service_role: server only, bypasses RLS, used for pruning dead push
-- subscriptions and any future admin tooling. Mirrors Supabase defaults.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
