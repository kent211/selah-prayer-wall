-- ============================================================================
-- Selah Church Prayer Wall — Canonical Schema, Grants, RLS & Free-Tier Guards
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.
-- ============================================================================

-- 1. Core Prayer Requests
create table if not exists public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  display_name text,
  is_anonymous boolean not null default false,
  content text not null check (char_length(content) between 10 and 1000),
  category text not null check (category in (
    'Health',
    'Family',
    'Studies',
    'Work and Career',
    'Relationships',
    'Spiritual Growth',
    'Personal Struggles',
    'Others'
  )),
  status text not null default 'active',
  author_id uuid references auth.users(id) on delete set null,
  device_id text,
  answered_at timestamptz,
  praise_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint anonymous_hides_name check (not is_anonymous or display_name is null),
  constraint named_has_display_name check (
    is_anonymous or (display_name is not null and char_length(btrim(display_name)) between 2 and 60)
  )
);

-- Upgrade existing installations without losing data
alter table public.prayer_requests add column if not exists device_id text;
alter table public.prayer_requests add column if not exists answered_at timestamptz;
alter table public.prayer_requests add column if not exists praise_note text;

-- Safely replace any legacy status check constraint to include 'answered'
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.prayer_requests'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.prayer_requests drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.prayer_requests
  add constraint prayer_requests_status_check
  check (status in ('active', 'answered', 'archived', 'removed'));

alter table public.prayer_requests
  drop constraint if exists prayer_requests_praise_note_length;
alter table public.prayer_requests
  add constraint prayer_requests_praise_note_length
  check (praise_note is null or char_length(btrim(praise_note)) <= 400);

-- 2. "I'm Praying" Acknowledgments (1 per participant per request)
create table if not exists public.prayer_acknowledgments (
  id uuid primary key default gen_random_uuid(),
  prayer_request_id uuid not null references public.prayer_requests(id) on delete cascade,
  participant_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (prayer_request_id, participant_id)
);

-- 3. Quiet Encouragements (1 active blessing per participant per request)
create table if not exists public.prayer_encouragements (
  id uuid primary key default gen_random_uuid(),
  prayer_request_id uuid not null references public.prayer_requests(id) on delete cascade,
  participant_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (message in (
    'Praying for peace',
    'Standing with you',
    'Trusting God with you',
    'Lifting you up'
  )),
  created_at timestamptz not null default now(),
  unique (prayer_request_id, participant_id)
);

-- 4. Personal Saved Prayers (private to each visitor, never alters public wall order)
create table if not exists public.saved_prayers (
  id uuid primary key default gen_random_uuid(),
  prayer_request_id uuid not null references public.prayer_requests(id) on delete cascade,
  participant_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (prayer_request_id, participant_id)
);

-- 5. Moderation Reports (1 report per visitor per request; reviewed by church moderators)
create table if not exists public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  prayer_request_id uuid not null references public.prayer_requests(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in (
    'spam',
    'inappropriate',
    'sensitive_personal_info',
    'harassment',
    'other'
  )),
  details text check (details is null or char_length(btrim(details)) <= 500),
  status text not null default 'open' check (status in (
    'open',
    'reviewed',
    'dismissed',
    'actioned'
  )),
  created_at timestamptz not null default now(),
  unique (prayer_request_id, reporter_id)
);

-- Performance indexes
create index if not exists idx_prayer_requests_active_created
  on public.prayer_requests (created_at desc)
  where status = 'active';

create index if not exists idx_prayer_requests_author_recent
  on public.prayer_requests (author_id, created_at desc);

create index if not exists idx_prayer_requests_author_status
  on public.prayer_requests (author_id, status, created_at desc);

create index if not exists idx_prayer_requests_device_active
  on public.prayer_requests (device_id)
  where status = 'active' and device_id is not null;

create index if not exists idx_prayer_requests_answered_at
  on public.prayer_requests (answered_at desc)
  where status = 'answered';

create index if not exists idx_prayer_acks_request
  on public.prayer_acknowledgments (prayer_request_id);

create index if not exists idx_prayer_encouragements_request
  on public.prayer_encouragements (prayer_request_id);

create index if not exists idx_saved_prayers_participant
  on public.saved_prayers (participant_id, created_at desc);

create index if not exists idx_moderation_reports_prayer
  on public.moderation_reports (prayer_request_id, created_at desc);

create index if not exists idx_moderation_reports_reporter_recent
  on public.moderation_reports (reporter_id, created_at desc);

-- ============================================================================
-- Server-Side Rate Limiting, Spam, Per-Device Cap & Free-Tier Safety Ceiling
-- ============================================================================
create or replace function public.enforce_prayer_submission_guards()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  url_count integer;
  total_wall_rows integer;
  active_author_count integer;
  active_device_count integer;
  burst_count integer;
  daily_count integer;
  has_duplicate boolean;
  normalized_content text;
begin
  -- 1. Global free-tier storage safety ceiling (protects free Supabase quota)
  select count(*) into total_wall_rows
  from public.prayer_requests
  where status in ('active', 'answered');

  if total_wall_rows >= 10000 then
    raise exception 'WALL_CAPACITY_REACHED: The prayer wall has reached its current storage limit. Please contact church staff.'
      using errcode = '22023';
  end if;

  -- 2. URL spam filter
  select count(*) into url_count
  from regexp_matches(new.content, '(https?://|www\.)', 'gi');

  if url_count > 2 then
    raise exception 'SPAM_BLOCKED: Prayer requests cannot contain multiple web links.'
      using errcode = '22023';
  end if;

  -- 3. Per-session active prayer cap (max 5 active prayers at once)
  if new.author_id is not null and new.status = 'active' then
    select count(*) into active_author_count
    from public.prayer_requests
    where author_id = new.author_id
      and status = 'active';

    if active_author_count >= 5 then
      raise exception 'ACTIVE_LIMIT_EXCEEDED: You can have up to 5 active prayer requests at a time. Mark one as answered or delete an older request to share a new one.'
        using errcode = '22023';
    end if;
  end if;

  -- 4. Per-device/gadget active prayer cap (max 5 active prayers per device_id)
  if new.device_id is not null and btrim(new.device_id) <> '' and new.status = 'active' then
    select count(*) into active_device_count
    from public.prayer_requests
    where device_id = new.device_id
      and status = 'active';

    if active_device_count >= 5 then
      raise exception 'ACTIVE_LIMIT_EXCEEDED: This device already has 5 active prayer requests. Mark one as answered or delete an older request first.'
        using errcode = '22023';
    end if;
  end if;

  if new.author_id is not null then
    -- 5. Burst rate limit: max 5 requests per 10 minutes
    select count(*) into burst_count
    from public.prayer_requests
    where author_id = new.author_id
      and created_at >= now() - interval '10 minutes';

    if burst_count >= 5 then
      raise exception 'RATE_LIMIT_EXCEEDED: You have shared several prayer requests recently. Please pause a few minutes before sharing another.'
        using errcode = '22023';
    end if;

    -- 6. Daily flood limit: max 20 requests per 24 hours
    select count(*) into daily_count
    from public.prayer_requests
    where author_id = new.author_id
      and created_at >= now() - interval '24 hours';

    if daily_count >= 20 then
      raise exception 'RATE_LIMIT_EXCEEDED: You have reached the daily prayer request limit. Please try again tomorrow.'
        using errcode = '22023';
    end if;

    -- 7. Duplicate protection: reject identical normalized text within 60 seconds
    normalized_content := lower(regexp_replace(btrim(new.content), '\s+', ' ', 'g'));

    select exists (
      select 1
      from public.prayer_requests
      where author_id = new.author_id
        and created_at >= now() - interval '60 seconds'
        and lower(regexp_replace(btrim(content), '\s+', ' ', 'g')) = normalized_content
    ) into has_duplicate;

    if has_duplicate then
      raise exception 'DUPLICATE_PRAYER: This prayer request was already shared a moment ago.'
        using errcode = '22023';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_prayer_submission_guards on public.prayer_requests;
create trigger trg_enforce_prayer_submission_guards
  before insert on public.prayer_requests
  for each row
  execute function public.enforce_prayer_submission_guards();

-- Protect immutable fields & enforce caps on updates (e.g., marking as answered)
create or replace function public.enforce_prayer_update_guards()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  answered_count integer;
  active_count integer;
begin
  -- Owners may only transition status / praise_note / answered_at / updated_at
  if new.content is distinct from old.content
     or new.category is distinct from old.category
     or new.is_anonymous is distinct from old.is_anonymous
     or new.display_name is distinct from old.display_name
     or new.author_id is distinct from old.author_id
     or new.device_id is distinct from old.device_id then
    raise exception 'IMMUTABLE_FIELD: Prayer text, author, and category cannot be edited after posting.'
      using errcode = '22023';
  end if;

  if new.status = 'answered' and old.status <> 'answered' then
    select count(*) into answered_count
    from public.prayer_requests
    where author_id = new.author_id
      and status = 'answered';

    if answered_count >= 20 then
      raise exception 'ANSWERED_LIMIT_EXCEEDED: You have 20 saved answered prayers. Please permanently delete an older answered prayer to free space.'
        using errcode = '22023';
    end if;

    if new.answered_at is null then
      new.answered_at := now();
    end if;
  end if;

  if new.status = 'active' and old.status <> 'active' then
    select count(*) into active_count
    from public.prayer_requests
    where author_id = new.author_id
      and status = 'active'
      and id <> new.id;

    if active_count >= 5 then
      raise exception 'ACTIVE_LIMIT_EXCEEDED: You can have up to 5 active prayer requests at a time.'
        using errcode = '22023';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_enforce_prayer_update_guards on public.prayer_requests;
create trigger trg_enforce_prayer_update_guards
  before update on public.prayer_requests
  for each row
  execute function public.enforce_prayer_update_guards();

create or replace function public.enforce_moderation_report_guards()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  recent_reports integer;
begin
  select count(*) into recent_reports
  from public.moderation_reports
  where reporter_id = new.reporter_id
    and created_at >= now() - interval '1 hour';

  if recent_reports >= 10 then
    raise exception 'REPORT_RATE_LIMIT: You have submitted several reports recently. Please wait before submitting another.'
      using errcode = '22023';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_moderation_report_guards on public.moderation_reports;
create trigger trg_enforce_moderation_report_guards
  before insert on public.moderation_reports
  for each row
  execute function public.enforce_moderation_report_guards();

-- Free-tier maintenance helper: run manually or schedule weekly via pg_cron
create or replace function public.cleanup_old_prayers(
  active_retention_days integer default 90,
  answered_retention_days integer default 180
)
returns table(deleted_requests integer, deleted_reports integer)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  req_deleted integer := 0;
  rep_deleted integer := 0;
begin
  with removed as (
    delete from public.prayer_requests
    where (status = 'removed' and updated_at < now() - interval '30 days')
       or (status = 'active' and created_at < now() - make_interval(days => active_retention_days))
       or (status = 'answered' and coalesce(answered_at, updated_at) < now() - make_interval(days => answered_retention_days))
    returning id
  )
  select count(*) into req_deleted from removed;

  with old_reports as (
    delete from public.moderation_reports
    where status in ('reviewed', 'dismissed', 'actioned')
      and created_at < now() - interval '90 days'
    returning id
  )
  select count(*) into rep_deleted from old_reports;

  return query select req_deleted, rep_deleted;
end;
$$;

revoke all on function public.cleanup_old_prayers(integer, integer) from public, anon, authenticated;

-- Optional weekly pg_cron schedule (enable pg_cron extension in Supabase Dashboard first):
-- select cron.schedule(
--   'selah-weekly-cleanup',
--   '0 3 * * 0',
--   $$select public.cleanup_old_prayers(90, 180);$$
-- );

-- ============================================================================
-- Expose tables to Supabase Data API roles (paired with RLS below)
-- ============================================================================
grant usage on schema public to anon, authenticated;

grant select on public.prayer_requests to anon, authenticated;
grant insert, update, delete on public.prayer_requests to authenticated;

revoke select on public.prayer_acknowledgments from anon;
grant select, insert, delete on public.prayer_acknowledgments to authenticated;

grant select on public.prayer_encouragements to anon, authenticated;
grant insert, update, delete on public.prayer_encouragements to authenticated;

grant select, insert, delete on public.saved_prayers to authenticated;

grant select, insert on public.moderation_reports to authenticated;

-- ============================================================================
-- Enable Row Level Security (RLS)
-- ============================================================================
alter table public.prayer_requests enable row level security;
alter table public.prayer_acknowledgments enable row level security;
alter table public.prayer_encouragements enable row level security;
alter table public.saved_prayers enable row level security;
alter table public.moderation_reports enable row level security;

-- prayer_requests policies
drop policy if exists "Public can read active prayer requests" on public.prayer_requests;
create policy "Public can read active prayer requests"
  on public.prayer_requests for select
  to anon, authenticated
  using (status in ('active', 'answered'));

drop policy if exists "Authors can read their own prayer requests" on public.prayer_requests;
create policy "Authors can read their own prayer requests"
  on public.prayer_requests for select
  to authenticated
  using (author_id = (select auth.uid()));

drop policy if exists "Visitors can submit active prayer requests" on public.prayer_requests;
create policy "Visitors can submit active prayer requests"
  on public.prayer_requests for insert
  to authenticated
  with check (
    status = 'active'
    and author_id = (select auth.uid())
  );

drop policy if exists "Authors can update their own prayer status" on public.prayer_requests;
create policy "Authors can update their own prayer status"
  on public.prayer_requests for update
  to authenticated
  using (author_id = (select auth.uid()))
  with check (
    author_id = (select auth.uid())
    and status in ('active', 'answered')
  );

drop policy if exists "Authors can permanently delete their own prayer requests" on public.prayer_requests;
create policy "Authors can permanently delete their own prayer requests"
  on public.prayer_requests for delete
  to authenticated
  using (author_id = (select auth.uid()));

-- prayer_acknowledgments policies (author-only counts; visitors only see their own toggle)
drop policy if exists "Public can read prayer acknowledgments" on public.prayer_acknowledgments;
drop policy if exists "Visitors can read own acknowledgments or counts on own prayers" on public.prayer_acknowledgments;
create policy "Visitors can read own acknowledgments or counts on own prayers"
  on public.prayer_acknowledgments for select
  to authenticated
  using (
    participant_id = (select auth.uid())
    or exists (
      select 1
      from public.prayer_requests pr
      where pr.id = prayer_acknowledgments.prayer_request_id
        and pr.author_id = (select auth.uid())
    )
  );

drop policy if exists "Visitors can add their own prayer acknowledgment" on public.prayer_acknowledgments;
create policy "Visitors can add their own prayer acknowledgment"
  on public.prayer_acknowledgments for insert
  to authenticated
  with check (participant_id = (select auth.uid()));

drop policy if exists "Visitors can remove their own prayer acknowledgment" on public.prayer_acknowledgments;
create policy "Visitors can remove their own prayer acknowledgment"
  on public.prayer_acknowledgments for delete
  to authenticated
  using (participant_id = (select auth.uid()));

-- prayer_encouragements policies
drop policy if exists "Public can read prayer encouragements" on public.prayer_encouragements;
create policy "Public can read prayer encouragements"
  on public.prayer_encouragements for select
  to anon, authenticated
  using (true);

drop policy if exists "Visitors can add their own encouragement" on public.prayer_encouragements;
create policy "Visitors can add their own encouragement"
  on public.prayer_encouragements for insert
  to authenticated
  with check (participant_id = (select auth.uid()));

drop policy if exists "Visitors can update their own encouragement" on public.prayer_encouragements;
create policy "Visitors can update their own encouragement"
  on public.prayer_encouragements for update
  to authenticated
  using (participant_id = (select auth.uid()))
  with check (participant_id = (select auth.uid()));

drop policy if exists "Visitors can remove their own encouragement" on public.prayer_encouragements;
create policy "Visitors can remove their own encouragement"
  on public.prayer_encouragements for delete
  to authenticated
  using (participant_id = (select auth.uid()));

-- saved_prayers policies (strictly private to each visitor)
drop policy if exists "Visitors can read only their own saved prayers" on public.saved_prayers;
create policy "Visitors can read only their own saved prayers"
  on public.saved_prayers for select
  to authenticated
  using (participant_id = (select auth.uid()));

drop policy if exists "Visitors can save prayers to their own list" on public.saved_prayers;
create policy "Visitors can save prayers to their own list"
  on public.saved_prayers for insert
  to authenticated
  with check (participant_id = (select auth.uid()));

drop policy if exists "Visitors can remove prayers from their own list" on public.saved_prayers;
create policy "Visitors can remove prayers from their own list"
  on public.saved_prayers for delete
  to authenticated
  using (participant_id = (select auth.uid()));

-- moderation_reports policies
drop policy if exists "Visitors can read only their own reports" on public.moderation_reports;
create policy "Visitors can read only their own reports"
  on public.moderation_reports for select
  to authenticated
  using (reporter_id = (select auth.uid()));

drop policy if exists "Visitors can submit moderation reports" on public.moderation_reports;
create policy "Visitors can submit moderation reports"
  on public.moderation_reports for insert
  to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'open'
  );

-- Enable Supabase Realtime so new prayers and acknowledgments appear live across devices
do $$
begin
  begin
    alter publication supabase_realtime add table public.prayer_requests;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.prayer_acknowledgments;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.prayer_encouragements;
  exception when duplicate_object then null;
  end;
end;
$$;

-- Immediately refresh PostgREST's schema cache so new columns & tables work right away
notify pgrst, 'reload schema';
