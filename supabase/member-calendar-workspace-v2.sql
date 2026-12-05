-- Additive: preserves existing favorites, entries, reminders and device settings.
begin;

create table if not exists public.member_calendar_digest_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  time_zone text not null default 'UTC',
  next_digest_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists member_calendar_digest_due_idx
  on public.member_calendar_digest_preferences(next_digest_at) where enabled;
alter table public.member_calendar_digest_preferences enable row level security;
revoke all on public.member_calendar_digest_preferences from public, anon, authenticated;
grant select, delete on public.member_calendar_digest_preferences to authenticated;
grant insert (user_id, enabled, time_zone, updated_at), update (user_id, enabled, time_zone, updated_at)
  on public.member_calendar_digest_preferences to authenticated;
grant all on public.member_calendar_digest_preferences to service_role;
drop policy if exists member_calendar_digest_preferences_owner on public.member_calendar_digest_preferences;
create policy member_calendar_digest_preferences_owner on public.member_calendar_digest_preferences
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.member_calendar_digest_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_day date not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, local_day)
);
alter table public.member_calendar_digest_claims enable row level security;
revoke all on public.member_calendar_digest_claims from public, anon, authenticated;
grant all on public.member_calendar_digest_claims to service_role;

create or replace function public.schedule_member_calendar_digest() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare local_now timestamp; next_local timestamp;
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'Invalid calendar timezone';
  end if;
  local_now := now() at time zone new.time_zone;
  next_local := local_now::date + time '09:00';
  if next_local <= local_now then next_local := next_local + interval '1 day'; end if;
  new.next_digest_at := next_local at time zone new.time_zone;
  return new;
end;
$$;
revoke all on function public.schedule_member_calendar_digest() from public, anon, authenticated;
drop trigger if exists schedule_member_calendar_digest on public.member_calendar_digest_preferences;
create trigger schedule_member_calendar_digest before insert or update of enabled, time_zone
  on public.member_calendar_digest_preferences for each row execute function public.schedule_member_calendar_digest();

-- Service-only: bounded indexed due preferences, never a full favorites/user scan.
-- Advancing the schedule and inserting the unique claim are one transaction.
-- A crashed/failed push is deliberately not retried: at most one digest per day.
create or replace function public.member_calendar_date_key(value text) returns date
language plpgsql immutable strict security invoker set search_path = '' as $$
begin
  if substr(value, 1, 10) !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return substr(value, 1, 10)::date;
exception when invalid_datetime_format or datetime_field_overflow then return null;
end;
$$;
revoke all on function public.member_calendar_date_key(text) from public, anon, authenticated;
grant execute on function public.member_calendar_date_key(text) to service_role;

create or replace function public.claim_member_calendar_digests(p_limit integer default 100)
returns table (user_id uuid, local_day date, item_count bigint)
language sql security invoker set search_path = '' as $$
  with due as materialized (
    select p.user_id, p.time_zone, (now() at time zone p.time_zone)::date as local_day
    from public.member_calendar_digest_preferences p
    where p.enabled and p.next_digest_at <= now()
    order by p.next_digest_at
    limit greatest(1, least(coalesce(p_limit, 100), 100))
    for update skip locked
  ), advanced as (
    update public.member_calendar_digest_preferences p
    set next_digest_at = (d.local_day + 1 + time '09:00') at time zone d.time_zone
    from due d where p.user_id = d.user_id
    returning p.user_id
  ), counts as materialized (
    select d.user_id, d.local_day,
      (select count(distinct e.id) from public.member_favorites f
       join public.events e on f.favorite_id = 'event-' || e.id::text
       where f.user_id = d.user_id
         and public.member_calendar_date_key(coalesce(nullif(to_jsonb(e)->>'start_date', ''), e.date::text)) <= d.local_day
         and public.member_calendar_date_key(coalesce(nullif(e.end_date::text, ''), nullif(to_jsonb(e)->>'start_date', ''), e.date::text)) >= d.local_day
         and coalesce(to_jsonb(e)->>'event_status', '') not in ('cancelled', 'canceled', 'withdrawn', 'postponed'))
      + (select count(distinct e.source_id) from public.member_calendar_entries e
         join public.member_favorites f on f.user_id = e.user_id and f.favorite_id = 'event-' || e.source_id
         where e.user_id = d.user_id and e.source_type = 'event' and e.source_id !~ '^[0-9]+$'
           and e.status <> 'cancelled' and e.date_key <= d.local_day
           and coalesce(public.member_calendar_date_key(e.payload->>'endDate'), e.date_key) >= d.local_day
           and coalesce(e.payload->>'eventStatus', 'scheduled') not in ('cancelled', 'canceled', 'postponed', 'withdrawn'))
      + (select count(*) from public.member_calendar_entries e
         where e.user_id = d.user_id and e.source_type = 'personal'
           and e.status <> 'cancelled' and e.date_key = d.local_day) as item_count
    from due d join advanced a on a.user_id = d.user_id
    where exists (select 1 from public.member_push_subscriptions s
      where s.user_id = d.user_id and s.active and s.calendar_enabled)
      and (now() at time zone d.time_zone)::time >= time '09:00'
      and (now() at time zone d.time_zone)::time < time '10:00'
  ), claimed as (
    insert into public.member_calendar_digest_claims (user_id, local_day)
    select c.user_id, c.local_day from counts c where c.item_count > 0
    on conflict do nothing returning user_id, local_day
  )
  select c.user_id, c.local_day, n.item_count from claimed c
    join counts n on n.user_id = c.user_id and n.local_day = c.local_day;
$$;
revoke all on function public.claim_member_calendar_digests(integer) from public, anon, authenticated;
grant execute on function public.claim_member_calendar_digests(integer) to service_role;

notify pgrst, 'reload schema';
commit;
