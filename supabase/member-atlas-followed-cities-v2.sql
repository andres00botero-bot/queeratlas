-- Additive validator upgrade: accepts existing two-field documents unchanged.
-- No row rewrites, new grants, subscriptions or changes to account privacy.
begin;
create or replace function public.qa_valid_atlas_collections(document jsonb)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare entry jsonb; item jsonb; note record; seen text[] := '{}'; cities text[] := '{}';
begin
  if document is null or jsonb_typeof(document) <> 'object' or octet_length(document::text) > 200000 then return false; end if;
  if not (document ? 'collections' and document ? 'notes') or exists(select 1 from jsonb_object_keys(document) as keys(key) where key not in ('collections','notes','followedCities')) then return false; end if;
  if jsonb_typeof(document->'collections') <> 'array' or jsonb_typeof(document->'notes') <> 'object' then return false; end if;
  if jsonb_array_length(document->'collections') > 24 or (select count(*) from jsonb_object_keys(document->'notes')) > 1000 then return false; end if;
  for entry in select value from jsonb_array_elements(document->'collections') loop
    if jsonb_typeof(entry) <> 'object' then return false; end if;
    if (select count(*) from jsonb_object_keys(entry)) <> 3 or not (entry ? 'id' and entry ? 'name' and entry ? 'itemIds') then return false; end if;
    if jsonb_typeof(entry->'id') <> 'string' or (entry->>'id') !~ '^[A-Za-z0-9_-]{1,80}$' or (entry->>'id') = any(seen) then return false; end if;
    seen := array_append(seen, entry->>'id');
    if jsonb_typeof(entry->'name') <> 'string' or char_length(btrim(entry->>'name')) not between 1 and 60 then return false; end if;
    if jsonb_typeof(entry->'itemIds') <> 'array' then return false; end if;
    if jsonb_array_length(entry->'itemIds') > 500 then return false; end if;
    for item in select value from jsonb_array_elements(entry->'itemIds') loop
      if jsonb_typeof(item) <> 'string' or (item #>> '{}') !~ '^([0-9]+|event-[A-Za-z0-9._:-]{1,120})$' then return false; end if;
    end loop;
  end loop;
  for note in select key, value from jsonb_each(document->'notes') loop
    if note.key !~ '^([0-9]+|event-[A-Za-z0-9._:-]{1,120})$' or jsonb_typeof(note.value) <> 'string' or char_length(note.value #>> '{}') > 500 then return false; end if;
  end loop;
  if document ? 'followedCities' then
    if jsonb_typeof(document->'followedCities') <> 'array' then return false; end if;
    if jsonb_array_length(document->'followedCities') > 24 then return false; end if;
    for item in select value from jsonb_array_elements(document->'followedCities') loop
      if jsonb_typeof(item) <> 'string' or char_length(item #>> '{}') > 80 or (item #>> '{}') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or (item #>> '{}') = any(cities) then return false; end if;
      cities := array_append(cities, item #>> '{}');
    end loop;
  end if;
  return true;
end;
$$;
revoke all on function public.qa_valid_atlas_collections(jsonb) from public, anon;
grant execute on function public.qa_valid_atlas_collections(jsonb) to authenticated, service_role;


notify pgrst,'reload schema';
commit;
