-- Pin only the 18 reviewed signatures; keep bodies, defaults, ACLs and roles.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $body$
declare schema_name text; signature text; target regprocedure; routine record;
begin
  foreach schema_name in array array['public','extensions'] loop
    if not exists(select from pg_namespace where nspname=schema_name) then
      raise exception 'Required trusted schema % is missing',schema_name;
    end if;
    if has_schema_privilege('anon',schema_name,'CREATE') or has_schema_privilege('authenticated',schema_name,'CREATE') then
      raise exception 'Untrusted CREATE privilege on schema %; review before pinning functions',schema_name;
    end if;
  end loop;

  foreach signature in array array[
    'qa_apply_vibe_migration_batch(text,integer,text[],boolean,boolean)',
    'qa_clamp_0_100(numeric)',
    'qa_content_submissions_set_updated_at()',
    'qa_create_vibe_migration_run(text,text,text)',
    'qa_editorial_touch_updated_at()',
    'qa_editorial_version_entry()',
    'qa_enforce_place_reserved_tag()',
    'qa_enforce_service_tag()',
    'qa_has_vibe_keywords(text)',
    'qa_infer_vibe_tags(text,text)',
    'qa_is_explicit_vibe_alias(text)',
    'qa_member_profiles_avatar_sync()',
    'qa_normalize_vibe_token(text)',
    'qa_push_vibe_tag(text[],text,integer)',
    'qa_set_updated_at()',
    'qa_stage_vibe_migration(text,boolean,boolean)',
    'qa_touch_updated_at()',
    'qa_vibe_tag_label(text)'
  ] loop
    target := to_regprocedure('public.'||signature);
    -- Older optional toolkits may not be installed in a fresh environment.
    if target is null then continue; end if;
    select p.proname,p.proconfig,pg_get_function_identity_arguments(p.oid) arguments
      into strict routine from pg_proc p where p.oid=target;
    -- Preserve an existing explicit pin, including a deliberately empty path.
    if exists(select from unnest(routine.proconfig) setting where setting like 'search_path=%') then continue; end if;
    execute format('alter function public.%I(%s) set search_path = pg_catalog, public, extensions, pg_temp',routine.proname,routine.arguments);
  end loop;
end $body$;
notify pgrst,'reload schema';
commit;
