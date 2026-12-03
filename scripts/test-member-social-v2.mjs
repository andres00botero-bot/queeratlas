import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const { PGlite } = await import("../node_modules/.cache/privacy-test-runtime/package/dist/index.js");
const db = new PGlite();
const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
// Reuse the existing isolated privacy fixture, without running its v1 assertions.
const existingTest = await read("scripts/test-member-privacy.mjs");
const fixture = existingTest.match(/await db\.exec\(`([\s\S]*?)`\);/)[1];
await db.exec(fixture);
await db.exec(`
  alter table auth.users add column email text;
  alter table member_profiles add column about text, add column pronouns text,
    add column updated_at timestamptz default now();
  alter table qa_dm_threads add column last_message_at timestamptz default now();
  alter table qa_dm_thread_state add column last_read_at timestamptz;
  create table qa_admin_users(email text);
  create table qa_ambassador_assignments(user_id uuid,role text,status text,starts_at timestamptz,ends_at timestamptz);
  alter table qa_ambassador_assignments add column city text, add column venue_id bigint;
  create table places(id bigint primary key,name text,seo_indexable boolean,seo_quality_status text);
`);
await db.exec(await read("supabase/member-privacy-v1.sql"));
await db.exec(await read("supabase/admin-direct-messaging-v1.sql"));
await db.exec(await read("supabase/member-directory-friends-v1.sql"));
await db.exec(await read("supabase/member-social-v2.sql"));
await db.exec(await read("supabase/member-social-v2.sql"));
await db.exec(await read("supabase/member-social-discovery-v2.sql"));
await db.exec(await read("supabase/member-social-discovery-v2.sql"));
await db.exec(await read("supabase/member-people-categories-v2.sql"));
await db.exec(await read("supabase/member-people-categories-v2.sql"));

const alice = "10000000-0000-0000-0000-000000000001";
const bob = "10000000-0000-0000-0000-000000000002";
const legacy = "10000000-0000-0000-0000-000000000003";
const admin = "10000000-0000-0000-0000-000000000004";
await db.exec(`
  insert into auth.users(id,email,email_confirmed_at) values
    ('${alice}','alice@example.invalid',now()),('${bob}','bob@example.invalid',now()),
    ('${legacy}','legacy@example.invalid',now()),('${admin}','admin@example.invalid',now());
  insert into qa_admin_users(email) values('admin@example.invalid');
  update qa_privacy_rollout set directory_open=true;
  insert into qa_member_privacy(user_id,alias,bio,joined_at) values
    ('${legacy}','OldAlias','Old private biography',now());
`);

async function asUser(id, action) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${id}',false);`);
  try { return await action(); } finally { await db.exec("reset role"); }
}
async function rpc(name, args = []) {
  const slots = args.map((_, index) => `$${index + 1}`).join(",");
  return db.query(`select public.${name}(${slots}) as value`, args);
}
async function complete(id, alias) {
  return asUser(id, async () => {
    await rpc("qa_privacy_save", [{ alias, bio: "A useful local introduction", discovery_city: "Copenhagen",
      shared_pronouns: "they/them", interests: ["Culture", "Nightlife"], share_bio: true,
      share_city: true, share_pronouns: true, share_interests: true, share_email: false }]);
    return rpc("qa_privacy_join", [true, true]);
  });
}

try {
  await asUser(alice, async () => {
    const state = (await rpc("qa_privacy_state")).rows[0].value;
    assert.equal(state.profile_complete, false);
    assert.equal(state.profile.share_bio, true);
    assert.equal(state.profile.share_city, true);
    assert.equal(state.profile.share_email, false);
    await assert.rejects(() => rpc("qa_privacy_join", [true, true]), /profile_required/);
  });
  await asUser(legacy, async () => {
    const state = (await rpc("qa_privacy_state")).rows[0].value;
    assert.equal(state.profile_complete, false);
    assert.equal(state.profile.alias, "OldAlias");
    assert.equal(state.profile.bio, "Old private biography");
    await assert.rejects(() => rpc("qa_privacy_join", [true, true]), /profile_required/);
  });
  const joined = await complete(alice, "AtlasAlice");
  assert.equal(joined.rows[0].value.profile_complete, true);
  await complete(bob, "AtlasBob");
  await asUser(alice, async () => {
    const list = await rpc("qa_privacy_search", ["", "", 0]);
    assert.deepEqual(list.rows.map((row) => row.value.alias), ["AtlasBob", "OldAlias"]);
    const oldProfile = (await rpc("qa_privacy_profile", [legacy])).rows[0].value;
    assert.equal(oldProfile.alias, "OldAlias");
    assert.equal(oldProfile.bio, "");
    assert.equal(oldProfile.discovery_city, "");
    assert.equal(oldProfile.email, "");
    assert.equal(oldProfile.avatar_path, "");
    await rpc("qa_privacy_contact", [legacy, "request"]);
    const profile = (await rpc("qa_privacy_profile", [bob])).rows[0].value;
    assert.equal(profile.relationship, "none");
    assert.equal(profile.email, "");
    assert.equal(profile.bio, "A useful local introduction");
    assert.deepEqual(profile.interests, ["Culture", "Nightlife"]);
    assert.equal((await rpc("qa_privacy_search", ["", "Berlin", 0])).rows.length, 0);
    assert.equal((await rpc("qa_privacy_messages", [bob])).rows.length, 0);
    await rpc("qa_privacy_send", [bob, "Hello from Copenhagen"]);
    await assert.rejects(() => db.query("insert into qa_dm_messages(thread_id,sender_id,body) select id,$1,'bypass' from qa_dm_threads", [alice]), /permission denied/);
    await assert.rejects(() => rpc("qa_privacy_send", [bob, "duplicate intro"]), /message_request_pending/);
  });
  await asUser(bob, async () => {
    const state = (await rpc("qa_privacy_state")).rows[0].value;
    assert.equal(state.message_requests[0].incoming, true);
    assert.equal(state.message_requests[0].state, "pending");
    assert.equal((await rpc("qa_privacy_messages", [alice])).rows.length, 1);
    await rpc("qa_privacy_message_request", [alice, "accept"]);
    await rpc("qa_privacy_message_request", [alice, "accept"]);
    await rpc("qa_privacy_send", [alice, "Hello back"]);
    assert.equal((await rpc("qa_privacy_messages", [alice])).rows.length, 2);
    await rpc("qa_privacy_save", [{ share_bio: false, share_city: false, share_pronouns: false,
      share_interests: false, share_email: true }]);
    const preview = (await rpc("qa_privacy_profile", [bob])).rows[0].value;
    assert.equal(preview.bio, "");
    assert.equal(preview.discovery_city, "");
    assert.deepEqual(preview.interests, []);
    await assert.rejects(() => rpc("qa_privacy_save", [{ bio: "" }]), /profile_required/);
  });
  await asUser(alice, async () => {
    const profile = (await rpc("qa_privacy_profile", [bob])).rows[0].value;
    assert.equal(profile.bio, "");
    assert.equal(profile.email, "bob@example.invalid");
    await rpc("qa_privacy_contact", [bob, "request"]);
    await rpc("qa_privacy_contact", [bob, "request"]);
  });
  await asUser(bob, async () => {
    await rpc("qa_privacy_contact", [alice, "accept"]);
    assert.equal((await rpc("qa_privacy_profile", [alice])).rows[0].value.relationship, "friend");
    await rpc("qa_privacy_block", [alice, true]);
    assert.equal((await rpc("qa_privacy_profile", [alice])).rows[0].value, null);
    await assert.rejects(() => rpc("qa_privacy_send", [alice, "blocked"]), /unavailable/);
    assert.equal((await rpc("qa_privacy_search", ["", "", 0])).rows.some(row => row.value.user_id === alice), false);
    await assert.rejects(() => db.query("select * from qa_member_message_requests"), /permission denied/);
    await rpc("qa_privacy_block", [alice, false]);
    await assert.rejects(() => rpc("qa_privacy_send", [alice, "unblock must not reactivate accepted request"]), /message_request_pending/);
    assert.equal((await rpc("qa_privacy_messages", [alice])).rows.length, 0);
  });
  await asUser(admin, async () => {
    await rpc("qa_privacy_send", [legacy, "Admin support works before profile completion"]);
    assert.equal((await rpc("qa_privacy_messages", [legacy])).rows.length, 1);
  });
  await asUser(legacy, async () => {
    await rpc("qa_privacy_send", [admin, "Thank you"]);
    assert.equal((await rpc("qa_privacy_messages", [admin])).rows.length, 2);
  });
  await asUser(alice, async () => {
    await rpc("qa_privacy_send", [legacy, "Hello — welcome to the community"]);
    await assert.rejects(() => rpc("qa_privacy_send", [legacy, "second intro"]), /message_request_pending/);
    assert.equal((await rpc("qa_privacy_messages", [legacy])).rows.length, 1);
  });
  await asUser(legacy, async () => {
    assert.equal((await rpc("qa_privacy_messages", [alice])).rows.length, 1);
    await assert.rejects(() => rpc("qa_privacy_send", [alice, "reply before profile setup"]), /unavailable/);
  });
  const editorial = "10000000-0000-0000-0000-000000000005";
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values('${editorial}','queeratlas.editorial@outlook.com',now());
    insert into qa_member_privacy(user_id,alias) values('${editorial}','Atlas Editorial'),('${admin}','Admin') on conflict(user_id) do update set alias=excluded.alias;
    insert into places(id,name,seo_indexable,seo_quality_status) values(1,'Public venue',true,'published'),(2,'Private draft venue',false,'draft');
    insert into qa_ambassador_assignments(user_id,role,city,venue_id,status,starts_at,ends_at) values
      ('${bob}','venue','copenhagen',1,'active',now()-interval '1 day',null),
      ('${bob}','venue','copenhagen',1,'active',now()-interval '1 day',null),
      ('${bob}','venue','copenhagen',2,'active',now()-interval '1 day',null),
      ('${bob}','city','berlin',null,'active',now()-interval '1 year',now()-interval '1 day'),
      ('${legacy}','city','copenhagen',null,'active',now()-interval '1 day',null),
      ('${editorial}','city','berlin',null,'active',now()+interval '1 day',null);
    update qa_member_contacts set state='accepted'
      where least(requester,recipient)=least('${alice}'::uuid,'${bob}'::uuid)
        and greatest(requester,recipient)=greatest('${alice}'::uuid,'${bob}'::uuid);
    insert into auth.users(id,email_confirmed_at)
      select ('20000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,now() from generate_series(1,51) n;
    insert into qa_member_privacy(user_id,alias)
      select ('20000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'Aardvark '||lpad(n::text,3,'0') from generate_series(1,51) n;
    update qa_member_privacy set alias='Admin' where user_id='20000000-0000-0000-0000-000000000001';
  `);
  await asUser(alice, async () => {
    const search = async (category, query = "", city = "", page = 0) => (await rpc("qa_privacy_search_people", [query,city,page,category])).rows.map(row => row.value);
    assert.deepEqual((await search("friends")).map(row => row.user_id), [bob]);
    assert.deepEqual((await search("city")).map(row => row.user_id), [legacy]);
    const venues = await search("venue");
    assert.deepEqual(venues.map(row => row.user_id), [bob]);
    assert(venues[0].ambassador_scopes.some(scope => scope.venue_name === "Public venue"));
    assert(!JSON.stringify(venues[0]).includes("Private draft venue"));
    assert.deepEqual((await search("support")).map(row => row.alias), ["Admin", "Atlas Editorial"]);
    assert((await search("support")).every(row => row.is_support === true));
    assert.equal((await search("other")).length, 50);
    assert.equal((await search("other", "", "", 1)).length, 1);
    assert((await search("other")).every(row => ![bob,legacy,admin,editorial].includes(row.user_id)));
    assert.equal((await search("venue", "AtlasBob")).length, 1);
    assert.equal((await search("venue", "missing")).length, 0);
    assert.equal((await search("city", "", "Copenhagen")).length, 1); // public ambassador city
    assert.equal((await search("city", "", "Berlin")).length, 0); // hidden/unshared home city and expired role
    assert.equal((await search("other", "Admin"))[0].is_support, false); // names cannot impersonate Support
    await assert.rejects(() => search("invalid"), /invalid_search/);
  });
  await db.exec("set role anon");
  await assert.rejects(() => rpc("qa_privacy_search_people", ["","",0,"all"]), /permission denied/);
  await assert.rejects(() => rpc("qa_privacy_profile", [alice]), /permission denied/);
  await db.exec("reset role");
  console.log("Member social v2 PostgreSQL checks passed.");
} finally {
  await db.close();
}
