-- Preserve policy roles, commands, names and restrictive/permissive semantics.
-- Cache only statement-constant auth.uid()/auth.jwt(), never row-dependent checks.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create function pg_temp.qa_cache_policy_auth(expression text)
returns text language plpgsql as $body$
declare
  remaining text := expression;
  result text := '';
  matched text[];
  token text;
  position integer;
  pattern text := $rx$(\(\s*SELECT\s+auth\.(uid|jwt)\(\)(\s+AS\s+[[:alnum:]_]+)?\s*\)|E?'(?:''|\\.|[^'\\])*'|"(?:""|[^"])*"|\mauth\.(uid|jwt)\(\))$rx$;
begin
  if expression is null then return null; end if;
  loop
    matched := regexp_match(remaining,pattern,'i');
    exit when matched is null;
    token := matched[1];
    position := strpos(remaining,token);
    result := result || left(remaining,position-1);
    if lower(token) in ('auth.uid()','auth.jwt()') then
      result := result || '(SELECT ' || token || ')';
    else
      -- Leave literals, quoted identifiers and existing InitPlans untouched.
      result := result || token;
    end if;
    remaining := substr(remaining,position+length(token));
  end loop;
  return result || remaining;
end $body$;

do $body$
declare policy_row record; new_using text; new_check text; command text;
begin
  for policy_row in
    select n.nspname,c.relname,p.polname,pg_get_expr(p.polqual,p.polrelid) using_expression,
      pg_get_expr(p.polwithcheck,p.polrelid) check_expression
    from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
    order by c.oid,p.polname
  loop
    new_using := pg_temp.qa_cache_policy_auth(policy_row.using_expression);
    new_check := pg_temp.qa_cache_policy_auth(policy_row.check_expression);
    if new_using is distinct from policy_row.using_expression or new_check is distinct from policy_row.check_expression then
      command := format('alter policy %I on %I.%I',policy_row.polname,policy_row.nspname,policy_row.relname);
      if new_using is not null then command := command || format(' using (%s)',new_using); end if;
      if new_check is not null then command := command || format(' with check (%s)',new_check); end if;
      execute command;
    end if;
  end loop;
end $body$;
drop function pg_temp.qa_cache_policy_auth(text);

-- Remove only exact duplicates of the same role/command/permissive policy.
-- Distinct owner/admin/privacy rules and every restrictive gate remain.
do $body$
declare pair record; old_policy pg_policy%rowtype; kept_policy pg_policy%rowtype;
begin
  for pair in select * from (values
    ('qa_delete_own_or_admin','qa_member_profiles_delete_own_or_admin'),
    ('qa_insert_own_or_admin','qa_member_profiles_insert_own_or_admin'),
    ('qa_member_profiles_insert_own_v1','qa_privacy_profile_insert'),
    ('qa_update_own_or_admin','qa_member_profiles_update_own_or_admin'),
    ('qa_member_profiles_update_own_v1','qa_privacy_profile_update')
  ) names(remove_name,keep_name) loop
    select * into old_policy from pg_policy where polrelid=to_regclass('public.member_profiles') and polname=pair.remove_name;
    if not found then continue; end if;
    select * into kept_policy from pg_policy where polrelid=old_policy.polrelid and polname=pair.keep_name;
    if not found or not old_policy.polpermissive or not kept_policy.polpermissive
      or old_policy.polcmd<>kept_policy.polcmd or old_policy.polroles<>kept_policy.polroles
      or pg_get_expr(old_policy.polqual,old_policy.polrelid) is distinct from pg_get_expr(kept_policy.polqual,kept_policy.polrelid)
      or pg_get_expr(old_policy.polwithcheck,old_policy.polrelid) is distinct from pg_get_expr(kept_policy.polwithcheck,kept_policy.polrelid) then
      raise exception 'Policy % is not an exact duplicate',pair.remove_name;
    end if;
    execute format('drop policy %I on public.member_profiles',pair.remove_name);
  end loop;
end $body$;

-- These duplicates back UNIQUE constraints. Preserve the canonical UNIQUE/PK,
-- compare the complete index signature, and use no CASCADE/dependency bypass.
do $body$
declare pair record; old_constraint pg_constraint%rowtype; kept_constraint pg_constraint%rowtype;
  old_index pg_index%rowtype; kept_index pg_index%rowtype; relation regclass;
begin
  for pair in select * from (values
    ('public.member_favorites','member_favorites_user_favorite_key','member_favorites_user_id_favorite_id_key'),
    ('public.member_profiles','member_profiles_user_id_key','member_profiles_pkey'),
    ('qa_retired_atlas_20261203.member_plans','member_plans_user_client_key','member_plans_user_id_client_id_key')
  ) names(table_name,remove_name,keep_name) loop
    relation := to_regclass(pair.table_name);
    select * into old_constraint from pg_constraint where conrelid=relation and conname=pair.remove_name;
    if not found then continue; end if;
    select * into kept_constraint from pg_constraint where conrelid=relation and conname=pair.keep_name;
    if not found then raise exception 'Required replacement constraint % missing',pair.keep_name; end if;
    select * into old_index from pg_index where indexrelid=old_constraint.conindid;
    select * into kept_index from pg_index where indexrelid=kept_constraint.conindid;
    if old_constraint.contype<>'u' or kept_constraint.contype not in ('u','p')
      or old_constraint.conkey<>kept_constraint.conkey
      or old_constraint.condeferrable<>kept_constraint.condeferrable or old_constraint.condeferred<>kept_constraint.condeferred
      or not old_index.indisunique or not kept_index.indisunique or not old_index.indisvalid or not kept_index.indisvalid
      or old_index.indisprimary or old_index.indisreplident or old_index.indisclustered
      or old_index.indkey<>kept_index.indkey or old_index.indclass<>kept_index.indclass
      or old_index.indcollation<>kept_index.indcollation or old_index.indoption<>kept_index.indoption
      or old_index.indnkeyatts<>kept_index.indnkeyatts or old_index.indnatts<>kept_index.indnatts
      or old_index.indnullsnotdistinct<>kept_index.indnullsnotdistinct
      or old_index.indexprs::text is distinct from kept_index.indexprs::text
      or old_index.indpred::text is distinct from kept_index.indpred::text
      or (select relam from pg_class where oid=old_index.indexrelid)<>(select relam from pg_class where oid=kept_index.indexrelid) then
      raise exception 'Constraint % does not have an equivalent retained index',pair.remove_name;
    end if;
    if exists(select from pg_proc where strpos(prosrc,pair.remove_name)>0) then
      raise exception 'A stored routine names constraint %',pair.remove_name;
    end if;
    execute format('alter table %s drop constraint %I',relation,pair.remove_name);
  end loop;
end $body$;
notify pgrst,'reload schema';
commit;
