import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "../node_modules/.cache/privacy-test-runtime/package/dist/index.js";
const db = new PGlite();
const A="00000000-0000-4000-8000-000000000001", B="00000000-0000-4000-8000-000000000002", ADMIN="00000000-0000-4000-8000-000000000003";
const migration=await readFile(new URL("../supabase/rls-index-optimization-v1.sql",import.meta.url),"utf8");
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
    grant usage on schema auth to anon,authenticated;
    create function qa_is_admin() returns boolean language sql stable as $$ select auth.uid()='${ADMIN}'::uuid $$;
    create table docs(id integer primary key,owner_id uuid,private boolean,title text);
    create table blocks(blocker uuid,blocked uuid);
    insert into blocks values('${A}','${B}');
    insert into docs values(1,'${A}',false,'Owner A'),(2,'${B}',false,'Owner B'),(3,'${B}',true,'Private B'),(4,'${ADMIN}',false,'Admin');
    alter table docs enable row level security;
    create policy doc_public on docs for select to anon using(not private);
    create policy doc_owner on docs for select to authenticated using(owner_id=auth.uid());
    create policy doc_admin_read on docs for select to authenticated using((auth.jwt()->>'email')='admin@example.test');
    create policy doc_insert on docs for insert to authenticated with check(owner_id=auth.uid());
    create policy doc_update on docs for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
    create policy doc_admin_update on docs for update to authenticated using(qa_is_admin()) with check(qa_is_admin());
    create policy doc_delete on docs for delete to authenticated using(owner_id=auth.uid());
    create policy doc_block_gate on docs as restrictive for all to authenticated using(not exists(select from blocks where blocker=auth.uid() and blocked=docs.owner_id));
    create table labels(id integer,label text,"auth.uid()" uuid);
    insert into labels values(1,'auth.uid()','${A}'),(2,'auth.uid()','${B}'),(3,'other','${A}');
    alter table labels enable row level security;
    create policy label_literal on labels for select to authenticated using(label='auth.uid()' and "auth.uid()"=auth.uid());
    create policy label_already_cached on labels for update to authenticated using("auth.uid()"=(select auth.uid()));
    create table member_profiles(user_id uuid primary key,display_name text);
    alter table member_profiles add constraint member_profiles_user_id_key unique(user_id);
    insert into member_profiles values('${A}','A'),('${B}','B'),('${ADMIN}','Admin');
    alter table member_profiles enable row level security;
    create policy profile_owner_gate on member_profiles as restrictive for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
    create policy profile_read on member_profiles for select to authenticated using(user_id=auth.uid() or qa_is_admin());
    create policy qa_delete_own_or_admin on member_profiles for delete to authenticated using(user_id=auth.uid() or qa_is_admin());
    create policy qa_member_profiles_delete_own_or_admin on member_profiles for delete to authenticated using(user_id=auth.uid() or qa_is_admin());
    create policy qa_insert_own_or_admin on member_profiles for insert to authenticated with check(user_id=auth.uid() or qa_is_admin());
    create policy qa_member_profiles_insert_own_or_admin on member_profiles for insert to authenticated with check(user_id=auth.uid() or qa_is_admin());
    create policy qa_member_profiles_insert_own_v1 on member_profiles for insert to authenticated with check(user_id=auth.uid());
    create policy qa_privacy_profile_insert on member_profiles for insert to authenticated with check(user_id=auth.uid());
    create policy qa_update_own_or_admin on member_profiles for update to authenticated using(user_id=auth.uid() or qa_is_admin()) with check(user_id=auth.uid() or qa_is_admin());
    create policy qa_member_profiles_update_own_or_admin on member_profiles for update to authenticated using(user_id=auth.uid() or qa_is_admin()) with check(user_id=auth.uid() or qa_is_admin());
    create policy qa_member_profiles_update_own_v1 on member_profiles for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
    create policy qa_privacy_profile_update on member_profiles for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
    create table member_favorites(id integer primary key,user_id uuid,favorite_id text,
      constraint member_favorites_user_favorite_key unique(user_id,favorite_id));
    alter table member_favorites add constraint member_favorites_user_id_favorite_id_key unique(user_id,favorite_id);
    insert into member_favorites values(1,'${A}','one'),(2,'${B}','two');
    alter table member_favorites enable row level security;
    create policy favorite_owner on member_favorites for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
    create schema qa_retired_atlas_20261203;
    create table qa_retired_atlas_20261203.member_plans(id integer primary key,user_id uuid,client_id text,
      constraint member_plans_user_client_key unique(user_id,client_id));
    alter table qa_retired_atlas_20261203.member_plans add constraint member_plans_user_id_client_id_key unique(user_id,client_id);
    grant select on docs,labels,member_profiles,member_favorites to anon;
    grant select,insert,update,delete on docs,labels,member_profiles,member_favorites to authenticated;
    grant select on blocks to authenticated;
  `);
  async function roleSnapshot(id) {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)", [id||"",JSON.stringify({email:id===ADMIN?"admin@example.test":"member@example.test"})]);
    await db.exec(`set local role ${id?"authenticated":"anon"}`);
    const result={};
    for (const [table,column] of [["docs","id"],["labels","id"],["member_profiles","user_id"],["member_favorites","id"]]) {
      result[table]=(await db.query(`select ${column} from ${table} order by ${column}`)).rows;
    }
    for (const [name,sql,args] of [
      ["insertOwn","insert into docs values(900,$1,false,'new') returning id",[id||A]],
      ["insertOther","insert into docs values(901,$1,false,'other') returning id",[B]],
      ["updateOwn","update docs set title='changed' where owner_id=$1 returning id",[id||A]],
      ["transferOwner","update docs set owner_id=$1 where id=1 returning id",[B]],
      ["deleteOther","delete from docs where owner_id=$1 returning id",[B]],
      ["profileOther","update member_profiles set display_name='changed' where user_id=$1 returning user_id",[B]],
      ["upsertFavorite","insert into member_favorites values(900,$1,'one') on conflict(user_id,favorite_id) do update set favorite_id=excluded.favorite_id returning user_id",[id||A]],
    ]) {
      await db.exec("savepoint operation");
      try { result[name]={rows:(await db.query(sql,args)).rows}; }
      catch(error) {result[name]={error:error.code};}
      await db.exec("rollback to savepoint operation; release savepoint operation");
    }
    await db.exec("rollback");return result;
  }
  const actors=[null,A,B,ADMIN];
  const before=[];
  for (const id of actors) before.push([id,await roleSnapshot(id)]);
  // A named stored-routine reference must abort, not silently lose a constraint.
  await db.exec("create function dependency_probe() returns text language sql as $$select 'member_favorites_user_favorite_key'::text$$");
  await assert.rejects(db.exec(migration),/stored routine names constraint/);
  await db.exec("rollback; drop function dependency_probe()");
  const beforePolicies=(await db.query("select polname,polcmd,polroles,polpermissive from pg_policy order by polname")).rows;
  await db.exec(migration);
  const once=(await db.query("select polname,pg_get_expr(polqual,polrelid) q,pg_get_expr(polwithcheck,polrelid) c from pg_policy order by polname")).rows;
  await db.exec(migration);
  assert.deepEqual((await db.query("select polname,pg_get_expr(polqual,polrelid) q,pg_get_expr(polwithcheck,polrelid) c from pg_policy order by polname")).rows,once,"Migration must be idempotent");
  for (const [id,expected] of before) assert.deepEqual(await roleSnapshot(id),expected,`Permissions changed for ${id||'anon'}`);
  for (const policy of (await db.query("select polname,polcmd,polroles,polpermissive from pg_policy order by polname")).rows) {
    assert.deepEqual(policy,beforePolicies.find(old=>old.polname===policy.polname),"Role, command and restrictive/permissive type must remain unchanged");
  }
  assert.equal(once.length,beforePolicies.length-5);
  assert.ok(once.some(p=>p.q?.includes("SELECT auth.uid()")));
  assert.ok(once.find(p=>p.polname==='label_literal').q.includes("'auth.uid()'"));
  assert.equal((await db.query("select count(*)::integer n from pg_constraint where conname in ('member_favorites_user_favorite_key','member_profiles_user_id_key','member_plans_user_client_key')")).rows[0].n,0);
  assert.equal((await db.query("select count(*)::integer n from pg_constraint where conname in ('member_favorites_user_id_favorite_id_key','member_profiles_pkey','member_plans_user_id_client_id_key')")).rows[0].n,3);
  console.log("RLS/index optimization passed: same anon/owner/other/admin read-write decisions, blocking/owner gates, transfer checks, quoted literals, idempotence, dependency refusal, retained unique constraints and upserts.");
} finally { await db.close(); }
