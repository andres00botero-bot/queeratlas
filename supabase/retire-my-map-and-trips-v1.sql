-- Apply only after frontend My map, trip planning AND Live vibe removal is published.
-- Move original relations into a restricted restoration archive. All rows,
-- indexes, constraints and auth.users ON DELETE CASCADE remain intact.
-- Keep static vibe/vibe_tags, venue/event intelligence, favorites, calendar,
-- push, profiles, Community, reviews and reports unchanged.
-- Verified 2026-12-03: 5 plans, 42 check-ins, 16 live signals; no embedded
-- venue_intel.live_vibe or event_intel.live_vibe keys exist, so no JSON rewrite.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $$
declare t text;
begin
  if to_regnamespace('qa_retired_atlas_20261203') is not null then
    raise exception 'Retirement schema already exists; inspect before retrying';
  end if;
  foreach t in array array['member_plans','qa_member_checkins','qa_place_vibe_signals'] loop
    if to_regclass('public.'||t) is null then raise exception 'Expected public.%',t; end if;
    if exists(select 1 from pg_constraint where contype='f'
      and confrelid=to_regclass('public.'||t) and conrelid<>confrelid)
      then raise exception 'Unexpected incoming foreign key for %',t; end if;
    if exists(select 1 from pg_depend d join pg_rewrite r on r.oid=d.objid
      where d.refobjid=to_regclass('public.'||t) and d.classid='pg_rewrite'::regclass)
      then raise exception 'Unexpected dependent view for %',t; end if;
    if exists(select 1 from pg_publication_tables where schemaname='public' and tablename=t)
      then raise exception 'Unexpected realtime publication for %',t; end if;
  end loop;
end $$;

create schema qa_retired_atlas_20261203 authorization postgres;
revoke all on schema qa_retired_atlas_20261203 from public,anon,authenticated,service_role;
alter default privileges in schema qa_retired_atlas_20261203
  revoke all on tables from public,anon,authenticated,service_role;
alter default privileges in schema qa_retired_atlas_20261203
  revoke all on sequences from public,anon,authenticated,service_role;

do $$
declare t text; p text;
begin
  foreach t in array array['member_plans','qa_member_checkins','qa_place_vibe_signals'] loop
    execute format('alter table public.%I set schema qa_retired_atlas_20261203',t);
    execute format('revoke all on table qa_retired_atlas_20261203.%I from public,anon,authenticated,service_role',t);
    execute format('alter table qa_retired_atlas_20261203.%I enable row level security',t);
    for p in select policyname from pg_policies where schemaname='qa_retired_atlas_20261203' and tablename=t loop
      execute format('drop policy %I on qa_retired_atlas_20261203.%I',p,t);
    end loop;
    execute format('comment on table qa_retired_atlas_20261203.%I is %L',t,
      'Feature retired 2026-12-03. Restricted restoration archive; account-deletion cleanup and auth.users cascade remain active.');
  end loop;
end $$;
-- The owned identity/serial sequence follows its table into the archive.
revoke all on all sequences in schema qa_retired_atlas_20261203 from public,anon,authenticated,service_role;

-- Remove only the obsolete Live vibe retention job, if this project later
-- enables cron. Current project has no cron schema/job at the audited date.
do $$
begin
  if to_regclass('cron.job') is not null then
    execute 'select cron.unschedule(jobid) from cron.job where jobname=$1'
      using 'qa_cleanup_place_vibe_signals_daily';
  end if;
end $$;
drop function if exists public.qa_cleanup_place_vibe_signals() restrict;

-- Shared deletion API retains its existing deletion-request gate and shared
-- cleanup; archived personal data is still erased on account deletion.
create or replace function public.qa_privacy_erase_private_atlas(target uuid)
returns void language plpgsql security definer set search_path=public as $$
declare t text;
begin
  if not exists(select 1 from qa_member_privacy where user_id=target and deletion_requested_at is not null)
    then raise exception 'deletion_not_requested'; end if;
  foreach t in array array['member_calendar_reminders','member_calendar_entries',
    'member_push_subscriptions','member_favorites',
    'qa_member_profile_memories','qa_presence'] loop
    if to_regclass('public.'||t) is not null then
      execute format('delete from public.%I where user_id=$1',t) using target;
    end if;
  end loop;
  delete from qa_retired_atlas_20261203.member_plans where user_id=target;
  delete from qa_retired_atlas_20261203.qa_member_checkins where user_id=target;
  delete from qa_retired_atlas_20261203.qa_place_vibe_signals where user_id=target;
  delete from member_following where follower_user_id=target or followed_user_id=target;
end $$;
revoke execute on function public.qa_privacy_erase_private_atlas(uuid) from public, anon, authenticated;
grant execute on function public.qa_privacy_erase_private_atlas(uuid) to service_role;
notify pgrst,'reload schema';
commit;
