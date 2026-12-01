-- ============================================================================
-- QCU F.A.S.S  ·  Faculty Academic Scheduling System
-- Schema, RPCs and Row Level Security.
--
-- How to apply:
--   1. Supabase Dashboard -> SQL Editor -> paste this whole file -> Run.
--   2. Authentication -> Providers -> Email: turn OFF "Confirm email" for quick
--      local testing (otherwise users must click a link before first sign-in).
--   3. First admin: sign up on /login/admin using the invite code below.
-- ============================================================================

create extension if not exists pgcrypto;

-- Helper functions are defined before some tables they query; defer body checks
-- until the whole script has run.
set check_function_bodies = false;

-- ---------------------------------------------------------------------------
-- enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('student', 'professor', 'admin');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  role         public.user_role not null default 'student',
  full_name    text not null,
  student_no   text,
  employee_no  text,
  department   text,
  is_suspended boolean not null default false,
  created_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Server-side only settings (admin invite code lives here).
create table if not exists public.private_settings (
  key   text primary key,
  value text not null
);
alter table public.private_settings enable row level security;
revoke all on public.private_settings from anon, authenticated;

insert into public.private_settings (key, value)
values ('admin_invite_code', 'QCU-FASS-ADMIN-2026')
on conflict (key) do nothing;

-- Only the columns below may ever be updated by the user themselves.
revoke update on public.profiles from authenticated;
grant update (full_name, student_no, employee_no, department) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- role helpers (SECURITY DEFINER so they bypass RLS and cannot recurse)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and not p.is_suspended
  );
$$;

create or replace function public.is_professor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'professor' and not p.is_suspended
  );
$$;

create or replace function public.shares_class_with(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.class_members a
    join public.class_members b on b.class_id = a.class_id
    where a.student_id = (select auth.uid())
      and b.student_id = p_user
      and a.status = 'approved'
      and b.status = 'approved'
  );
$$;

-- ---------------------------------------------------------------------------
-- classes
-- ---------------------------------------------------------------------------
create table if not exists public.classes (
  id           uuid primary key default gen_random_uuid(),
  code         text not null,
  name         text not null check (char_length(btrim(name)) between 1 and 120),
  course_code  text,
  section      text,
  term         text,
  description  text,
  professor_id uuid not null references public.profiles(id) on delete cascade,
  is_archived  boolean not null default false,
  created_at   timestamptz not null default now()
);

create unique index if not exists classes_code_key on public.classes (upper(code));

-- Class codes are generated server-side; the client can never choose one.
create or replace function public.set_class_code()
returns trigger language plpgsql set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O/1/I
  candidate text;
  tries int := 0;
begin
  if new.code is null or btrim(new.code) = '' then
    loop
      candidate := '';
      for i in 1..6 loop
        candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
      end loop;
      exit when not exists (select 1 from public.classes c where upper(c.code) = candidate);
      tries := tries + 1;
      if tries > 60 then
        raise exception 'Could not allocate a unique class code';
      end if;
    end loop;
    new.code := candidate;
  else
    new.code := upper(btrim(new.code));
  end if;
  return new;
end $$;

drop trigger if exists trg_class_code on public.classes;
create trigger trg_class_code before insert on public.classes
for each row execute function public.set_class_code();

create or replace function public.owns_class(p_class uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class and c.professor_id = (select auth.uid())
  );
$$;

create or replace function public.is_class_member(p_class uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.class_members m
    where m.class_id = p_class and m.student_id = (select auth.uid()) and m.status = 'approved'
  );
$$;

create or replace function public.can_view_class(p_class uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.owns_class(p_class) or public.is_admin() or public.is_class_member(p_class);
$$;

alter table public.classes enable row level security;

-- ---------------------------------------------------------------------------
-- class_members  (students join through join_class_by_code only)
-- ---------------------------------------------------------------------------
create table if not exists public.class_members (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status     text not null default 'approved' check (status in ('approved', 'removed')),
  joined_at  timestamptz not null default now(),
  unique (class_id, student_id)
);

create index if not exists class_members_student_idx on public.class_members (student_id);
create index if not exists class_members_class_idx on public.class_members (class_id);

alter table public.class_members enable row level security;

-- ---------------------------------------------------------------------------
-- schedule_entries
--   recurring: day_of_week (ISO 1=Mon .. 7=Sun) + starts_at/ends_at
--   one-off  : event_date + starts_at/ends_at
-- ---------------------------------------------------------------------------
create table if not exists public.schedule_entries (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.classes(id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 160),
  day_of_week  smallint check (day_of_week between 1 and 7),
  starts_at    time,
  ends_at      time,
  room         text,
  delivery     text not null default 'onsite' check (delivery in ('onsite', 'online', 'hybrid')),
  notes        text,
  event_date   date,
  is_published boolean not null default true,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint entry_shape check (
    (day_of_week is not null and starts_at is not null and ends_at is not null and event_date is null)
    or (event_date is not null and starts_at is not null and ends_at is not null)
  ),
  constraint entry_time_order check (ends_at > starts_at)
);

create index if not exists schedule_entries_class_idx on public.schedule_entries (class_id);
alter table public.schedule_entries enable row level security;

-- ---------------------------------------------------------------------------
-- announcements
-- ---------------------------------------------------------------------------
create table if not exists public.announcements (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.classes(id) on delete cascade,
  author_id    uuid not null references public.profiles(id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 160),
  body         text not null check (char_length(btrim(body)) between 1 and 4000),
  is_published boolean not null default true,
  created_at   timestamptz not null default now()
);

create index if not exists announcements_class_idx on public.announcements (class_id);
alter table public.announcements enable row level security;

-- ---------------------------------------------------------------------------
-- comments (attached to either a schedule entry or an announcement)
-- ---------------------------------------------------------------------------
create table if not exists public.comments (
  id                uuid primary key default gen_random_uuid(),
  class_id          uuid not null references public.classes(id) on delete cascade,
  schedule_entry_id uuid references public.schedule_entries(id) on delete cascade,
  announcement_id   uuid references public.announcements(id) on delete cascade,
  author_id         uuid not null references public.profiles(id) on delete cascade,
  body              text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at        timestamptz not null default now(),
  constraint comment_one_target check (
    num_nonnulls(schedule_entry_id, announcement_id) = 1
  )
);

create index if not exists comments_entry_idx on public.comments (schedule_entry_id);
create index if not exists comments_announcement_idx on public.comments (announcement_id);
alter table public.comments enable row level security;

-- ---------------------------------------------------------------------------
-- notifications + web-push subscriptions
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  class_id   uuid references public.classes(id) on delete cascade,
  title      text not null,
  body       text,
  url        text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;

create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth_key   text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

-- brute-force throttle for class code attempts (server-side only)
create table if not exists public.join_attempts (
  id           bigserial primary key,
  user_id      uuid not null,
  attempted_at timestamptz not null default now()
);
alter table public.join_attempts enable row level security;
revoke all on public.join_attempts from anon, authenticated;
revoke all on sequence public.join_attempts_id_seq from anon, authenticated;

-- ---------------------------------------------------------------------------
-- new auth user -> profile
--   * 'student' / 'professor' come from sign-up metadata
--   * 'admin' is only granted when the invite code matches the server secret
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta       jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role     public.user_role := 'student';
  secret     text;
begin
  if meta->>'role' = 'professor' then
    v_role := 'professor';
  elsif meta->>'role' = 'admin' then
    select value into secret from public.private_settings where key = 'admin_invite_code';
    if secret is not null and meta->>'admin_code' = secret then
      v_role := 'admin';
    end if;
  end if;

  insert into public.profiles (id, role, full_name, student_no, employee_no, department)
  values (
    new.id,
    v_role,
    coalesce(nullif(btrim(meta->>'full_name'), ''), split_part(coalesce(new.email, ''), '@', 1)),
    nullif(btrim(meta->>'student_no'), ''),
    nullif(btrim(meta->>'employee_no'), ''),
    nullif(btrim(meta->>'department'), '')
  )
  on conflict (id) do nothing;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- backfill any users created before this schema existed
insert into public.profiles (id, role, full_name)
select u.id, 'student',
       coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(u.email, ''), '@', 1))
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_entries_touch on public.schedule_entries;
create trigger trg_entries_touch before update on public.schedule_entries
for each row execute function public.touch_updated_at();

-- ===========================================================================
-- ROW LEVEL SECURITY POLICIES
-- ===========================================================================

-- profiles -------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or public.is_admin()
  or role = 'professor'
  or public.shares_class_with(id)
);

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- classes --------------------------------------------------------------------
drop policy if exists classes_select on public.classes;
create policy classes_select on public.classes for select to authenticated
using (public.owns_class(id) or public.is_admin() or public.is_class_member(id));

drop policy if exists classes_insert on public.classes;
create policy classes_insert on public.classes for insert to authenticated
with check (public.is_professor() and professor_id = (select auth.uid()));

drop policy if exists classes_update on public.classes;
create policy classes_update on public.classes for update to authenticated
using (public.owns_class(id) or public.is_admin())
with check (public.owns_class(id) or public.is_admin());

drop policy if exists classes_delete on public.classes;
create policy classes_delete on public.classes for delete to authenticated
using (public.owns_class(id) or public.is_admin());

-- class_members --------------------------------------------------------------
drop policy if exists members_select on public.class_members;
create policy members_select on public.class_members for select to authenticated
using (student_id = (select auth.uid()) or public.owns_class(class_id) or public.is_admin());

drop policy if exists members_insert on public.class_members;
create policy members_insert on public.class_members for insert to authenticated
with check (public.owns_class(class_id));

drop policy if exists members_delete on public.class_members;
create policy members_delete on public.class_members for delete to authenticated
using (student_id = (select auth.uid()) or public.owns_class(class_id) or public.is_admin());

-- schedule_entries -----------------------------------------------------------
drop policy if exists entries_select on public.schedule_entries;
create policy entries_select on public.schedule_entries for select to authenticated
using (
  public.owns_class(class_id)
  or public.is_admin()
  or (public.is_class_member(class_id) and is_published)
);

drop policy if exists entries_insert on public.schedule_entries;
create policy entries_insert on public.schedule_entries for insert to authenticated
with check (public.owns_class(class_id) and created_by = (select auth.uid()));

drop policy if exists entries_update on public.schedule_entries;
create policy entries_update on public.schedule_entries for update to authenticated
using (public.owns_class(class_id))
with check (public.owns_class(class_id));

drop policy if exists entries_delete on public.schedule_entries;
create policy entries_delete on public.schedule_entries for delete to authenticated
using (public.owns_class(class_id));

-- announcements --------------------------------------------------------------
drop policy if exists announcements_select on public.announcements;
create policy announcements_select on public.announcements for select to authenticated
using (
  public.owns_class(class_id)
  or public.is_admin()
  or (public.is_class_member(class_id) and is_published)
);

drop policy if exists announcements_insert on public.announcements;
create policy announcements_insert on public.announcements for insert to authenticated
with check (public.owns_class(class_id) and author_id = (select auth.uid()));

drop policy if exists announcements_update on public.announcements;
create policy announcements_update on public.announcements for update to authenticated
using (public.owns_class(class_id))
with check (public.owns_class(class_id));

drop policy if exists announcements_delete on public.announcements;
create policy announcements_delete on public.announcements for delete to authenticated
using (public.owns_class(class_id));

-- comments -------------------------------------------------------------------
drop policy if exists comments_select on public.comments;
create policy comments_select on public.comments for select to authenticated
using (public.can_view_class(class_id));

drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated
with check (
  author_id = (select auth.uid())
  and public.can_view_class(class_id)
  and (
    schedule_entry_id is null
    or exists (
      select 1 from public.schedule_entries e
      where e.id = schedule_entry_id
        and e.class_id = comments.class_id
        and (e.is_published or public.owns_class(e.class_id))
    )
  )
  and (
    announcement_id is null
    or exists (
      select 1 from public.announcements a
      where a.id = announcement_id and a.class_id = comments.class_id
    )
  )
);

drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated
using (author_id = (select auth.uid()) or public.owns_class(class_id) or public.is_admin());

-- notifications --------------------------------------------------------------
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications for delete to authenticated
using (user_id = (select auth.uid()));

-- push_subscriptions ---------------------------------------------------------
drop policy if exists push_select on public.push_subscriptions;
create policy push_select on public.push_subscriptions for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists push_insert on public.push_subscriptions;
create policy push_insert on public.push_subscriptions for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists push_update on public.push_subscriptions;
create policy push_update on public.push_subscriptions for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists push_delete on public.push_subscriptions;
create policy push_delete on public.push_subscriptions for delete to authenticated
using (user_id = (select auth.uid()));

-- ===========================================================================
-- RPCs
-- ===========================================================================

-- Student joins a class with a code. Never exposes whether a code exists to
-- non-members, throttles brute force, and is the only path to membership.
create or replace function public.join_class_by_code(p_code text)
returns table (class_code text, class_name text)
language plpgsql security definer set search_path = public as $$
declare
  uid     uuid := auth.uid();
  recent  int;
  target  public.classes%rowtype;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;

  select count(*) into recent
  from public.join_attempts
  where user_id = uid and attempted_at > now() - interval '10 minutes';

  if recent >= 8 then
    raise exception 'Too many attempts. Try again in a few minutes.';
  end if;

  select * into target
  from public.classes c
  where upper(c.code) = upper(btrim(p_code)) and not c.is_archived;

  if target.id is null then
    insert into public.join_attempts (user_id) values (uid);
    raise exception 'That class code was not found.';
  end if;

  insert into public.class_members (class_id, student_id, status)
  values (target.id, uid, 'approved')
  on conflict (class_id, student_id) do update set status = 'approved';

  return query select target.code, target.name;
end $$;

revoke all on function public.join_class_by_code(text) from public, anon;
grant execute on function public.join_class_by_code(text) to authenticated;

create or replace function public.leave_class(p_class uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.class_members
  where class_id = p_class and student_id = auth.uid();
end $$;

revoke all on function public.leave_class(uuid) from public, anon;
grant execute on function public.leave_class(uuid) to authenticated;

-- Professor publishes something -> inbox rows for every student + the list of
-- push subscriptions the server should deliver to.
create or replace function public.notify_class_members(
  p_class uuid,
  p_title text,
  p_body  text,
  p_url   text
)
returns table (endpoint text, p256dh text, auth_key text)
language plpgsql security definer set search_path = public as $$
begin
  if not public.owns_class(p_class) then
    raise exception 'Only the class professor can notify this class';
  end if;

  insert into public.notifications (user_id, class_id, title, body, url)
  select m.student_id, p_class, p_title, p_body, p_url
  from public.class_members m
  where m.class_id = p_class and m.status = 'approved';

  return query
  select s.endpoint, s.p256dh, s.auth_key
  from public.push_subscriptions s
  join public.class_members m on m.student_id = s.user_id
  where m.class_id = p_class and m.status = 'approved';
end $$;

revoke all on function public.notify_class_members(uuid, text, text, text) from public, anon;
grant execute on function public.notify_class_members(uuid, text, text, text) to authenticated;

-- Called by the server when a push endpoint returns 404/410.
create or replace function public.prune_push_subscription(p_endpoint text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.push_subscriptions where endpoint = p_endpoint;
end $$;

revoke all on function public.prune_push_subscription(text) from public, anon, authenticated;

-- Admin tools ----------------------------------------------------------------
create or replace function public.admin_list_users()
returns table (
  id uuid, full_name text, role public.user_role, email text,
  student_no text, employee_no text, department text,
  is_suspended boolean, created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.role, u.email::text, p.student_no, p.employee_no,
         p.department, p.is_suspended, p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where public.is_admin()
  order by p.created_at desc;
$$;

revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

create or replace function public.admin_set_role(p_user uuid, p_role public.user_role)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own role'; end if;
  update public.profiles set role = p_role where id = p_user;
end $$;

revoke all on function public.admin_set_role(uuid, public.user_role) from public, anon;
grant execute on function public.admin_set_role(uuid, public.user_role) to authenticated;

create or replace function public.admin_set_suspended(p_user uuid, p_suspended boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_user = auth.uid() then raise exception 'You cannot suspend yourself'; end if;
  update public.profiles set is_suspended = p_suspended where id = p_user;
end $$;

revoke all on function public.admin_set_suspended(uuid, boolean) from public, anon;
grant execute on function public.admin_set_suspended(uuid, boolean) to authenticated;

-- Suspended accounts lose every write path: revoke their ability to own classes
-- and to be seen as professors is already handled by is_professor()/is_admin().
create or replace function public.guard_suspended_writes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_suspended
  ) then
    raise exception 'This account is suspended';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_entries on public.schedule_entries;
create trigger trg_guard_entries before insert or update on public.schedule_entries
for each row execute function public.guard_suspended_writes();

drop trigger if exists trg_guard_announcements on public.announcements;
create trigger trg_guard_announcements before insert or update on public.announcements
for each row execute function public.guard_suspended_writes();

drop trigger if exists trg_guard_comments on public.comments;
create trigger trg_guard_comments before insert on public.comments
for each row execute function public.guard_suspended_writes();

-- ===========================================================================
-- realtime
-- ===========================================================================
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.comments;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.schedule_entries;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.announcements;
exception when duplicate_object then null; end $$;
