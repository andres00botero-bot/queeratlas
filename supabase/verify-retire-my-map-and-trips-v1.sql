-- Read-only verification after retirement. Returns only metadata/counts.
select t as retired_table,
  to_regclass('public.'||t) is null as public_table_removed,
  to_regclass('qa_retired_atlas_20261203.'||t) is not null as restoration_copy_exists,
  not has_schema_privilege('anon','qa_retired_atlas_20261203','USAGE') as anon_schema_denied,
  not has_schema_privilege('authenticated','qa_retired_atlas_20261203','USAGE') as member_schema_denied,
  not has_schema_privilege('service_role','qa_retired_atlas_20261203','USAGE') as api_service_schema_denied,
  not has_table_privilege('authenticated','qa_retired_atlas_20261203.'||t,'SELECT') as member_archive_read_denied,
  (select relrowsecurity from pg_class where oid=to_regclass('qa_retired_atlas_20261203.'||t)) as archive_rls_enabled,
  (select count(*)=0 from pg_policies where schemaname='qa_retired_atlas_20261203' and tablename=t) as retired_policies_removed,
  (select count(*)=1 from pg_constraint where conrelid=to_regclass('qa_retired_atlas_20261203.'||t) and contype='f' and confrelid='auth.users'::regclass and confdeltype='c') as account_delete_cascade_kept
from unnest(array['member_plans','qa_member_checkins','qa_place_vibe_signals']) as t;

select 'member_plans' as retired_table,count(*) as preserved_rows from qa_retired_atlas_20261203.member_plans
union all select 'qa_member_checkins',count(*) from qa_retired_atlas_20261203.qa_member_checkins
union all select 'qa_place_vibe_signals',count(*) from qa_retired_atlas_20261203.qa_place_vibe_signals;

select
  to_regclass('public.member_favorites') is not null as favorites_kept,
  to_regclass('public.member_calendar_entries') is not null as calendar_kept,
  to_regclass('public.member_calendar_reminders') is not null as reminders_kept,
  to_regclass('public.member_push_subscriptions') is not null as push_kept,
  to_regprocedure('public.qa_cleanup_place_vibe_signals()') is null as live_cleanup_removed,
  not has_function_privilege('authenticated','public.qa_privacy_erase_private_atlas(uuid)','EXECUTE') as member_erase_rpc_denied,
  not has_function_privilege('anon','public.qa_privacy_erase_private_atlas(uuid)','EXECUTE') as anon_erase_rpc_denied,
  has_function_privilege('service_role','public.qa_privacy_erase_private_atlas(uuid)','EXECUTE') as verified_account_delete_rpc_kept,
  (select position('delete from qa_retired_atlas_20261203.member_plans where user_id=target' in prosrc)>0
    and position('delete from qa_retired_atlas_20261203.qa_member_checkins where user_id=target' in prosrc)>0
    and position('delete from qa_retired_atlas_20261203.qa_place_vibe_signals where user_id=target' in prosrc)>0
    from pg_proc where oid='public.qa_privacy_erase_private_atlas(uuid)'::regprocedure) as archive_privacy_cleanup_present;

-- Empty result expected: no other public function references retired tables.
select p.proname as stale_retired_function
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.prokind='f'
  and p.prosrc ~ '(member_plans|qa_member_checkins|qa_place_vibe_signals)'
  and p.proname<>'qa_privacy_erase_private_atlas';
