import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "../node_modules/.cache/privacy-test-runtime/package/dist/index.js";
const read = file => readFile(new URL(`../supabase/${file}`,import.meta.url),"utf8");
const db = new PGlite();
const A="00000000-0000-4000-8000-000000000001", B="00000000-0000-4000-8000-000000000002";
const migration=await read("function-search-path-hardening-v1.sql");
function definition(source,name) {
  const start=source.search(new RegExp("create or replace function public\\."+name+"\\s*\\(","i"));
  assert.ok(start>=0,`Missing real definition ${name}`);
  const tail=source.slice(start), delimiter=tail.match(/\bas\s+(\$[a-zA-Z0-9_]*\$)/i);
  assert.ok(delimiter,`Missing body delimiter ${name}`);
  const end=tail.indexOf(delimiter[1]+";",delimiter.index+delimiter[0].length);
  assert.ok(end>=0);return tail.slice(0,end+delimiter[1].length+1);
}
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema extensions; create schema auth; create schema spoof;
    revoke create on schema public from public,anon,authenticated;
    grant usage on schema public,extensions,auth,spoof to anon,authenticated;
    create function auth.uid() returns uuid language sql stable set search_path=pg_catalog as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create table places(id bigint primary key,owner_id uuid,city text,name text,type text,vibe text,vibe_tags text[],description text,updated_at timestamptz);
    create table events(id bigint primary key,city text,name text,vibe text,vibe_tags text[],description text,updated_at timestamptz);
    create table global_events(id bigint primary key,city text,name text,vibe text,vibe_tags text[],description text,updated_at timestamptz);
    create table services(id integer,type text,vibe text,vibe_tags text[]);
    create table member_profiles(user_id uuid primary key,avatar_url text,avatar_path text,avatar_version integer,avatar_updated_at timestamptz,updated_at timestamptz);
    create table clock_probe(id integer,updated_at timestamptz);
    create table editorial_probe(id integer,version integer,last_updated_at date,updated_at timestamptz);
    create table submission_probe(id integer,updated_at timestamptz);
    create table editorial_clock_probe(id integer,updated_at timestamptz);
    insert into places values(1,'${A}','copenhagen','Club','club','Techno',array['techno','service'],'Electronic dancefloor',null);
    insert into member_profiles(user_id,avatar_version) values('${A}',1);
    insert into clock_probe values(1,null);insert into editorial_probe values(1,1,'2000-01-01',null);
    insert into submission_probe values(1,null);insert into editorial_clock_probe values(1,null);
    alter table places enable row level security;
    create policy owner_only on places for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
    grant select,update on places to authenticated;
    create function public.qa_clamp_0_100(v numeric) returns numeric language sql immutable as $$ select least(100::numeric,greatest(0::numeric,coalesce(v,0::numeric))) $$;
    create function public.qa_clamp_0_100(v text) returns text language sql set search_path='' as $$select v$$;
    create function public.unrelated_safe() returns text language sql set search_path='' as $$select 'safe'::text$$;
  `);
  const legacy=await read("vibe-legacy-migration-safe-v1.sql");
  await db.exec(legacy.slice(0,legacy.indexOf("create or replace function public.qa_normalize_vibe_token")));
  const sources=[
    ["vibe-legacy-migration-safe-v1.sql",["qa_normalize_vibe_token","qa_is_explicit_vibe_alias","qa_has_vibe_keywords","qa_vibe_tag_label"]],
    ["vibe-tags-backfill-v1.sql",["qa_push_vibe_tag","qa_infer_vibe_tags"]],
    ["vibe-legacy-migration-safe-v1.sql",["qa_create_vibe_migration_run","qa_stage_vibe_migration","qa_apply_vibe_migration_batch"]],
    ["service-store-tags-v1.sql",["qa_enforce_place_reserved_tag","qa_enforce_service_tag"]],
    ["avatar-system-step2-schema-v1.sql",["qa_member_profiles_avatar_sync"]],
    ["editorial-system-v1.sql",["qa_editorial_touch_updated_at","qa_editorial_version_entry"]],
    ["content-submissions-v1.sql",["qa_content_submissions_set_updated_at"]],
    ["direct-messaging-v1.sql",["qa_touch_updated_at"]],
    ["contact-us-v1.sql",["qa_set_updated_at"]],
  ];
  for(const [file,names] of sources){const source=await read(file);for(const name of names)await db.exec(definition(source,name));}
  await db.exec(`
    create trigger place_tags before update on places for each row execute function qa_enforce_place_reserved_tag();
    create trigger service_tags before insert on services for each row execute function qa_enforce_service_tag();
    create trigger avatar_sync before insert or update on member_profiles for each row execute function qa_member_profiles_avatar_sync();
    create trigger clock_touch before update on clock_probe for each row execute function qa_touch_updated_at();
    create trigger editorial_version before update on editorial_probe for each row execute function qa_editorial_version_entry();
    create trigger submission_touch before update on submission_probe for each row execute function qa_content_submissions_set_updated_at();
    create trigger editorial_touch before update on editorial_clock_probe for each row execute function qa_editorial_touch_updated_at();
    create trigger clock_set before update on events for each row execute function qa_set_updated_at();
    revoke execute on function qa_create_vibe_migration_run(text,text,text) from public;
    grant execute on function qa_create_vibe_migration_run(text,text,text) to service_role;
  `);
  const metadata=async()=> (await db.query(`select p.oid,p.proname,pg_get_function_arguments(p.oid) args,pg_get_function_result(p.oid) result,
    p.prosrc,p.prosecdef,p.provolatile,p.proisstrict,p.proparallel,p.procost,p.prorows,p.proowner,p.proacl,p.proconfig
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by p.oid`)).rows;
  async function snapshot() {
    await db.exec("begin");
    const scalar=(await db.query(`select qa_clamp_0_100(-5::numeric) lo,qa_clamp_0_100(150::numeric) hi,
      qa_normalize_vibe_token('  MEN_ONLY ') normalized,qa_is_explicit_vibe_alias('Techno') explicit,
      qa_has_vibe_keywords('Late techno dancefloor') keywords,qa_vibe_tag_label('sOcIaL') label,
      qa_push_vibe_tag(array['techno'],'pop',4) tags,qa_infer_vibe_tags('Techno club with drag','club') inferred`)).rows;
    const place=(await db.query("update places set vibe_tags=array['techno','service'] where id=1 returning vibe_tags")).rows;
    const store=(await db.query("update places set type='store' where id=1 returning vibe,vibe_tags")).rows;
    const service=(await db.query("insert into services values(1,'wellness','',array['pop']) returning vibe,vibe_tags")).rows;
    const avatar=(await db.query("update member_profiles set avatar_path='fixture/avatar.webp' returning avatar_version,avatar_updated_at is not null as stamped")).rows;
    const editorial=(await db.query("update editorial_probe set version=version returning version,last_updated_at=current_date as dated,updated_at is not null as stamped")).rows;
    const clocks=[];for(const table of ['clock_probe','submission_probe','editorial_clock_probe'])clocks.push((await db.query(`update ${table} set id=id returning updated_at is not null stamped`)).rows);
    const run=(await db.query("select qa_create_vibe_migration_run('fixture','Test','editor') run")).rows;
    await db.exec("rollback");return {scalar,place,store,service,avatar,editorial,clocks,run};
  }
  const before=await metadata(), results=await snapshot();
  assert.equal(before.filter(f=>!f.proconfig?.some(c=>c.startsWith('search_path='))).length,18);
  // An untrusted writable schema must never be accepted as part of the pin.
  await db.exec("grant create on schema extensions to authenticated");
  await assert.rejects(db.exec(migration),/Untrusted CREATE privilege/);await db.exec("rollback; revoke create on schema extensions from authenticated");
  await db.exec(migration);const once=await metadata();await db.exec(migration);assert.deepEqual(await metadata(),once);
  assert.deepEqual(await snapshot(),results);
  for(let i=0;i<before.length;i++) {
    const old={...before[i]},next={...once[i]};delete old.proconfig;delete next.proconfig;
    assert.deepEqual(next,old,"Only search_path may change; bodies/defaults/ACLs/ownership/security must remain identical");
  }
  assert.equal(once.filter(f=>f.proconfig?.includes('search_path=pg_catalog, public, extensions, pg_temp')).length,18);
  await db.exec("create function spoof.lower(text) returns text language sql immutable as $$select 'HIJACKED'::text$$");
  await db.exec("set search_path=spoof,pg_temp,public,extensions,pg_catalog");
  assert.equal((await db.query("select public.qa_normalize_vibe_token('Techno') value")).rows[0].value,'techno');
  for(const [actor,count] of [[A,1],[B,0]]) {
    await db.exec("begin");await db.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);await db.exec("set local role authenticated");
    assert.equal((await db.query("update public.places set vibe_tags=array['techno','service'] where id=1 returning vibe_tags")).rows.length,count);
    await assert.rejects(db.query("select public.qa_create_vibe_migration_run('forbidden','note','member')"),{code:'42501'});await db.exec("rollback");
  }
  console.log("Function search_path passed: 18 real definitions, scalar/tag/avatar/editorial/timestamp/run behavior, idempotence, unchanged bodies/defaults/ACLs/OIDs/security, owner/other RLS, hostile caller path, overload isolation and trusted-schema refusal.");
} finally { await db.close(); }
