-- Operator-only rollback. Restore frontend feature code separately.
-- Does not resurrect personal data already erased through account deletion.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $$
declare t text;
begin
  foreach t in array array['member_plans','qa_member_checkins','qa_place_vibe_signals'] loop
    if to_regclass('public.'||t) is not null or to_regclass('qa_retired_atlas_20261203.'||t) is null
      then raise exception 'Unexpected retirement state for %; refusing overwrite',t; end if;
  end loop;
end $$;
alter table qa_retired_atlas_20261203.member_plans set schema public;
comment on table public.member_plans is null;
alter table qa_retired_atlas_20261203.qa_member_checkins set schema public;
comment on table public.qa_member_checkins is null;
alter table qa_retired_atlas_20261203.qa_place_vibe_signals set schema public;
comment on table public.qa_place_vibe_signals is null;
grant select,insert,update,delete on public.member_plans to authenticated;
grant all on public.member_plans to service_role;
grant INSERT on public.qa_member_checkins to anon;
grant UPDATE on public.qa_member_checkins to anon;
grant DELETE on public.qa_member_checkins to anon;
grant TRUNCATE on public.qa_member_checkins to anon;
grant REFERENCES on public.qa_member_checkins to anon;
grant TRIGGER on public.qa_member_checkins to anon;
grant INSERT on public.qa_member_checkins to authenticated;
grant SELECT on public.qa_member_checkins to authenticated;
grant UPDATE on public.qa_member_checkins to authenticated;
grant DELETE on public.qa_member_checkins to authenticated;
grant TRUNCATE on public.qa_member_checkins to authenticated;
grant REFERENCES on public.qa_member_checkins to authenticated;
grant TRIGGER on public.qa_member_checkins to authenticated;
grant INSERT on public.qa_member_checkins to service_role;
grant SELECT on public.qa_member_checkins to service_role;
grant UPDATE on public.qa_member_checkins to service_role;
grant DELETE on public.qa_member_checkins to service_role;
grant TRUNCATE on public.qa_member_checkins to service_role;
grant REFERENCES on public.qa_member_checkins to service_role;
grant TRIGGER on public.qa_member_checkins to service_role;
grant INSERT on public.qa_place_vibe_signals to anon;
grant SELECT on public.qa_place_vibe_signals to anon;
grant UPDATE on public.qa_place_vibe_signals to anon;
grant DELETE on public.qa_place_vibe_signals to anon;
grant TRUNCATE on public.qa_place_vibe_signals to anon;
grant REFERENCES on public.qa_place_vibe_signals to anon;
grant TRIGGER on public.qa_place_vibe_signals to anon;
grant INSERT on public.qa_place_vibe_signals to authenticated;
grant SELECT on public.qa_place_vibe_signals to authenticated;
grant UPDATE on public.qa_place_vibe_signals to authenticated;
grant DELETE on public.qa_place_vibe_signals to authenticated;
grant TRUNCATE on public.qa_place_vibe_signals to authenticated;
grant REFERENCES on public.qa_place_vibe_signals to authenticated;
grant TRIGGER on public.qa_place_vibe_signals to authenticated;
grant INSERT on public.qa_place_vibe_signals to service_role;
grant SELECT on public.qa_place_vibe_signals to service_role;
grant UPDATE on public.qa_place_vibe_signals to service_role;
grant DELETE on public.qa_place_vibe_signals to service_role;
grant TRUNCATE on public.qa_place_vibe_signals to service_role;
grant REFERENCES on public.qa_place_vibe_signals to service_role;
grant TRIGGER on public.qa_place_vibe_signals to service_role;
-- Sequence grants needed by restored live-signal writes. The sequence follows
-- its owned table back to public; restore only that owned sequence's access.
do $$
declare seq_name text;
begin
  seq_name:=pg_get_serial_sequence('public.qa_place_vibe_signals','id');
  if seq_name is not null then
    execute format('grant usage,select on sequence %s to authenticated,service_role',seq_name);
  end if;
end $$;
create policy "member_plans_delete_own" on public.member_plans as PERMISSIVE for DELETE to "authenticated" using ((auth.uid() = user_id));
create policy "member_plans_insert_own" on public.member_plans as PERMISSIVE for INSERT to "authenticated" with check ((auth.uid() = user_id));
create policy "qa_delete_own_or_admin" on public.member_plans as PERMISSIVE for DELETE to "authenticated" using (((user_id = auth.uid()) OR qa_is_admin()));
create policy "qa_insert_own_or_admin" on public.member_plans as PERMISSIVE for INSERT to "authenticated" with check (((user_id = auth.uid()) OR qa_is_admin()));
create policy "qa_privacy_atlas_gate" on public.member_plans as RESTRICTIVE for ALL to "authenticated" using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "qa_privacy_atlas_owner" on public.member_plans as PERMISSIVE for ALL to "authenticated" using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "qa_privacy_owner_read" on public.member_plans as PERMISSIVE for SELECT to "authenticated" using ((user_id = auth.uid()));
create policy "qa_update_own_or_admin" on public.member_plans as PERMISSIVE for UPDATE to "authenticated" using (((user_id = auth.uid()) OR qa_is_admin())) with check (((user_id = auth.uid()) OR qa_is_admin()));
create policy "qa_member_checkins_delete_owner" on public.qa_member_checkins as PERMISSIVE for DELETE to "authenticated" using ((auth.uid() = user_id));
create policy "qa_member_checkins_insert_owner" on public.qa_member_checkins as PERMISSIVE for INSERT to "authenticated" with check ((auth.uid() = user_id));
create policy "qa_member_checkins_update_owner" on public.qa_member_checkins as PERMISSIVE for UPDATE to "authenticated" using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy "qa_privacy_atlas_gate" on public.qa_member_checkins as RESTRICTIVE for ALL to "authenticated" using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "qa_privacy_atlas_owner" on public.qa_member_checkins as PERMISSIVE for ALL to "authenticated" using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "qa_privacy_owner_read" on public.qa_member_checkins as PERMISSIVE for SELECT to "authenticated" using ((user_id = auth.uid()));
create policy "qa_place_vibe_signals_delete_admin" on public.qa_place_vibe_signals as PERMISSIVE for DELETE to "authenticated" using (qa_is_admin());
create policy "qa_place_vibe_signals_insert_self" on public.qa_place_vibe_signals as PERMISSIVE for INSERT to "authenticated" with check ((user_id = auth.uid()));
create policy "qa_place_vibe_signals_select_public" on public.qa_place_vibe_signals as PERMISSIVE for SELECT to "anon","authenticated" using (true);
create policy "qa_place_vibe_signals_update_self" on public.qa_place_vibe_signals as PERMISSIVE for UPDATE to "authenticated" using (((user_id = auth.uid()) OR qa_is_admin())) with check (((user_id = auth.uid()) OR qa_is_admin()));
CREATE OR REPLACE FUNCTION public.qa_privacy_erase_private_atlas(target uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t text;
begin
  if not exists(select 1 from qa_member_privacy where user_id=target and deletion_requested_at is not null)
    then raise exception 'deletion_not_requested'; end if;
  foreach t in array array['member_calendar_reminders','member_calendar_entries',
    'member_push_subscriptions','member_favorites','member_plans',
    'qa_member_checkins','qa_member_profile_memories','qa_presence'] loop
    if to_regclass('public.'||t) is not null then
      execute format('delete from public.%I where user_id=$1',t) using target;
    end if;
  end loop;
  delete from member_following where follower_user_id=target or followed_user_id=target;
end $function$
;
revoke execute on function public.qa_privacy_erase_private_atlas(uuid) from public, anon, authenticated;
grant execute on function public.qa_privacy_erase_private_atlas(uuid) to service_role;
CREATE OR REPLACE FUNCTION public.qa_cleanup_place_vibe_signals()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  deleted_count integer := 0;
begin
  delete from public.qa_place_vibe_signals
  where created_at < now() - interval '30 days';

  get diagnostics deleted_count = row_count;
  return coalesce(deleted_count, 0);
end;
$function$
;
-- Cleanup is operational only; do not restore the old PUBLIC/anon execute
-- permission on this SECURITY DEFINER function. Cron executes as its owner.
revoke execute on function public.qa_cleanup_place_vibe_signals() from public,anon,authenticated;
grant execute on function public.qa_cleanup_place_vibe_signals() to service_role;
-- No cron job was present at retirement; do not invent a new scheduled job.
drop schema qa_retired_atlas_20261203 restrict;
notify pgrst,'reload schema';
commit;
