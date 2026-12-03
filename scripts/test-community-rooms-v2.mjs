import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const { PGlite } = await import("../node_modules/.cache/privacy-test-runtime/package/dist/index.js");
const db = new PGlite();
const read = file => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const existingTest = await read("scripts/test-member-privacy.mjs");
await db.exec(existingTest.match(/await db\.exec\(`([\s\S]*?)`\);/)[1]);
await db.exec(`
  alter table auth.users add column email text;
  alter table member_profiles add column about text, add column pronouns text,
    add column updated_at timestamptz default now();
  alter table qa_dm_threads add column last_message_at timestamptz default now();
  alter table qa_dm_thread_state add column last_read_at timestamptz;
  create table qa_admin_users(email text);
  create table qa_ambassador_assignments(user_id uuid,role text,city text,venue_id bigint,status text,starts_at timestamptz,ends_at timestamptz);
  alter table community_topics alter column id set default gen_random_uuid();
  alter table community_topics add column name text, add column mood text,
    add column description text, add column author text,
    add column created_at timestamptz default now(), add column created_by_email text;
  alter table community_messages alter column id set default gen_random_uuid();
  alter table community_messages add column author text, add column text text,
    add column created_at timestamptz default now();
  create table events(id bigint primary key,name text,city text,start_date date,end_date date,
    seo_indexable boolean,seo_quality_status text,event_status text);
`);
for (const file of ["member-privacy-v1.sql", "admin-direct-messaging-v1.sql", "member-directory-friends-v1.sql", "member-social-v2.sql", "member-social-discovery-v2.sql"]) {
  await db.exec(await read(`supabase/${file}`));
}
// The generic privacy fixture uses a deny-all Admin stub. Model the production
// server-owned roster here so Rooms host checks exercise actual Admin authority.
await db.exec(`create or replace function public.qa_is_admin() returns boolean language sql stable security definer set search_path='' as $$ select public.qa_is_admin_user(auth.uid()) $$;`);

const alice = "30000000-0000-0000-0000-000000000001";
const bob = "30000000-0000-0000-0000-000000000002";
const admin = "30000000-0000-0000-0000-000000000003";
const ca = "30000000-0000-0000-0000-000000000004";
const incomplete = "30000000-0000-0000-0000-000000000005";
const legacyRoom = "31000000-0000-0000-0000-000000000001";
const legacyMessage = "32000000-0000-0000-0000-000000000001";
await db.exec(`
  insert into auth.users(id,email,email_confirmed_at) values
    ('${alice}','alice@example.invalid',now()),('${bob}','bob@example.invalid',now()),
    ('${admin}','admin@example.invalid',now()),('${ca}','ca@example.invalid',now()),
    ('${incomplete}','incomplete@example.invalid',now());
  insert into qa_admin_users(email) values('admin@example.invalid');
  update qa_privacy_rollout set directory_open=true;
  insert into qa_ambassador_assignments values('${ca}','city','copenhagen',null,'active',now()-interval '1 day',null);
  insert into events values
    (1,'Future public event','copenhagen',current_date+10,current_date+11,true,'published','scheduled'),
    (2,'Hidden event','copenhagen',current_date+10,current_date+11,false,'draft','scheduled'),
    (3,'Past event','berlin',current_date-30,current_date-29,true,'published','scheduled');
  insert into community_topics(id,name,mood,description,author,user_id,created_by_email)
    values('${legacyRoom}','Existing conversation','City question','Existing description','Legacy Author',null,'private@example.invalid');
  insert into community_messages(id,topic_id,author,text,user_id)
    values('${legacyMessage}','${legacyRoom}','legacy@example.invalid','Keep this existing message',null);
`);

async function asUser(id, action) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${id}',false);`);
  try { return await action(); } finally { await db.exec("reset role"); }
}
async function privacy(name, args = []) {
  const slots = args.map((_, index) => `$${index + 1}`).join(",");
  return (await db.query(`select public.qa_privacy_${name}(${slots}) as value`, args)).rows[0]?.value;
}
async function rooms(action, payload = {}) {
  return (await db.query("select public.qa_rooms($1,$2) as value", [action, payload])).rows[0].value;
}
async function complete(id, alias) {
  await asUser(id, async () => {
    await privacy("save", [{ alias, bio: "A useful local introduction", discovery_city: "Copenhagen",
      shared_pronouns: "they/them", interests: ["Culture"], share_email: false }]);
    await privacy("join", [true, true]);
  });
}

try {
  for (const [id, alias] of [[alice,"AtlasAlice"],[bob,"AtlasBob"],[admin,"Admin"],[ca,"AtlasCA"]]) await complete(id, alias);
  const migration = await read("supabase/community-rooms-v2.sql");
  await db.exec(migration);
  await db.exec(migration);

  const original = (await db.query("select id,text,thread_id from community_messages where id=$1", [legacyMessage])).rows[0];
  assert.equal(original.id, legacyMessage);
  assert.equal(original.text, "Keep this existing message");
  assert(original.thread_id, "Existing messages gain a discussion without being replaced");
  assert.equal((await db.query("select count(*)::int count from qa_room_threads where room_id=$1", [legacyRoom])).rows[0].count, 1);

  await asUser(incomplete, async () => {
    await assert.rejects(() => rooms("list"));
    await assert.rejects(() => rooms("create_room", { kind: "city", city: "berlin", name: "Berlin", description: "City conversation" }));
  });
  await asUser(alice, async () => {
    const list = await rooms("list");
    assert(list.rooms.some(room => room.id === legacyRoom));
    const history = await rooms("messages", { room_id: legacyRoom, thread_id: original.thread_id });
    assert.equal(history.messages[0].id, legacyMessage);
    assert.equal(history.messages[0].alias, "Member", "Unknown legacy author cannot leak an email address");
    const memberRoom = await rooms("create_room", { kind: "city", city: "berlin", name: "Berlin", description: "City conversation" });
    assert(memberRoom.room_id, "Completed members can create city rooms");
    await assert.rejects(() => rooms("create_room", { kind: "event", event_id: 99999 }));
    await assert.rejects(() => rooms("create_room", { kind: "event", event_id: 2 }));
    await assert.rejects(() => rooms("create_room", { kind: "event", event_id: 3 }));
  });

  const city = await asUser(ca, async () => {
    const permissions = await rooms("permissions");
    assert(permissions.host_cities.includes("copenhagen"));
    const existing = await rooms("create_room", { kind: "city", city: "berlin", name: "Berlin", description: "City conversation" });
    assert.equal(existing.existing,true);
    assert.equal((await rooms("room", {room_id:existing.room_id})).can_manage,false,"CA cannot manage another city unless creator");
    const created = await rooms("create_room", { kind: "city", city: "copenhagen", name: "Copenhagen", description: "Local tips and shared plans" });
    const duplicate = await rooms("create_room", { kind: "city", city: "copenhagen", name: "Duplicate", description: "Should reuse the city room" });
    assert.equal(duplicate.room_id, created.room_id);
    return created.room_id;
  });
  const eventRoom = await asUser(alice, async () => {
    const created = await rooms("create_room", { kind: "event", event_id: 1, description: "Make a plan around this event" });
    assert.equal((await rooms("create_room", { kind: "event", event_id: 1, description: "Make a plan around this event" })).room_id, created.room_id);
    return created.room_id;
  });
  const discussion = await asUser(alice, async () => {
    const request_id = "34000000-0000-0000-0000-000000000001";
    const thread = await rooms("create_thread", { room_id: city, title: "A practical question", text: "Where would you start?", request_id });
    const retry = await rooms("create_thread", { room_id: city, title: "A practical question", text: "Where would you start?", request_id });
    assert.equal(retry.thread_id, thread.thread_id);
    await assert.rejects(() => rooms("create_thread", { room_id: city, title: "A practical question", text: "A changed question must not silently disappear", request_id }), /invalid_retry/);
    const detail = await rooms("room", { room_id: city });
    assert(detail.threads.some(item => item.id === thread.thread_id));
    return thread.thread_id;
  });
  const rootMessage = await asUser(alice, async () => (await rooms("messages", { room_id: city, thread_id: discussion })).messages[0]);
  await asUser(bob, async () => {
    await rooms("follow", { room_id: city, following: true, muted: false });
    const request_id = "34000000-0000-0000-0000-000000000002";
    const sent = await rooms("send", { room_id: city, thread_id: discussion, text: "A helpful reply", reply_to: rootMessage.id, request_id });
    const retry = await rooms("send", { room_id: city, thread_id: discussion, text: "A helpful reply", reply_to: rootMessage.id, request_id });
    assert.equal(retry.message_id, sent.message_id);
    await assert.rejects(() => rooms("send", { room_id: city, thread_id: discussion, text: "Changed reply", reply_to: rootMessage.id, request_id }), /invalid_retry/);
    const messages = (await rooms("messages", { room_id: city, thread_id: discussion })).messages;
    assert.equal(messages.length, 2);
    assert.equal(messages[1].user_id, bob);
    assert.equal(messages[1].alias, "AtlasBob");
    assert.equal(messages[1].reply_to, rootMessage.id);
    await assert.rejects(() => rooms("send", { room_id: eventRoom, thread_id: discussion, text: "Wrong room" }));
    await assert.rejects(() => rooms("send", { room_id: city, thread_id: discussion, text: "Wrong parent", reply_to: legacyMessage }));
    await assert.rejects(() => rooms("pin", { room_id: city, thread_id: discussion, pinned: true }));
    await assert.rejects(() => rooms("close", { room_id: city, closed: true }));
    assert((await rooms("list", { filter: "mine" })).rooms.some(room => room.id === city));
    const muted = await rooms("follow", { room_id: city, following: true, muted: true });
    assert.equal(muted.muted, true);
  });
  await asUser(ca, async () => {
    await rooms("pin", { room_id: city, thread_id: discussion, pinned: true });
    assert((await rooms("room", { room_id: city })).threads.find(thread => thread.id === discussion).pinned);
    await rooms("close", { room_id: city, closed: true });
  });
  await asUser(alice, async () => {
    await assert.rejects(() => rooms("send", { room_id: city, thread_id: discussion, text: "Closed room" }));
    await assert.rejects(() => rooms("create_thread", { room_id: city, title: "Closed room", text: "Not allowed" }));
  });
  await asUser(admin, () => rooms("close", { room_id: city, closed: false }));

  // Same-timestamp rows must page by the (created_at,id) pair, not time alone.
  const stamp = "2026-01-01T10:00:00Z";
  await db.query(`insert into community_messages(id,topic_id,thread_id,user_id,author,text,created_at)
    select ('33000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,$1,$2,$3,'AtlasAlice','History '||n,$4::timestamptz
    from generate_series(1,105) n`, [city, discussion, alice, stamp]);
  await asUser(bob, async () => {
    const ids = new Set();
    let before;
    for (let page = 0; page < 4; page++) {
      const history = await rooms("messages", { room_id: city, thread_id: discussion, ...before });
      for (const message of history.messages) {
        assert(!ids.has(message.id), "History pages cannot repeat a message");
        ids.add(message.id);
      }
      if (!history.has_more) break;
      const oldest = history.messages[0];
      before = { before_at: oldest.created_at, before_id: oldest.id };
    }
    assert.equal(ids.size, 107, "All older messages remain reachable");
    const newest = (await rooms("messages", { room_id: city, thread_id: discussion })).messages.at(-1);
    await rooms("read", { thread_id: discussion, through_at: newest.created_at, through_id: newest.id });
    await assert.rejects(() => rooms("read", { thread_id: discussion, through_at: "2999-01-01T00:00:00Z", through_id: newest.id }), /invalid_cursor/);
    await assert.rejects(() => rooms("read", { thread_id: discussion, through_at: newest.created_at, through_id: legacyMessage }), /invalid_cursor/);
    await rooms("read", { thread_id: discussion, through_at: stamp, through_id: "33000000-0000-0000-0000-000000000001" });
    assert.equal((await rooms("list")).rooms.find(room => room.id === city).unread_count, 0);
  });
  await asUser(alice, () => rooms("send", { room_id: city, thread_id: discussion, text: "A new reply after reading" }));
  await asUser(bob, async () => {
    assert((await rooms("list")).rooms.find(room => room.id === city).unread_count > 0);
    await privacy("block", [alice, true]);
    await assert.rejects(() => rooms("messages", { room_id: city, thread_id: discussion }), /unavailable/);
    await rooms("follow", { room_id: city, following: false, muted: false });
    assert.equal((await rooms("list")).rooms.find(room => room.id === city).following, false);
    await assert.rejects(() => db.query("insert into community_messages(topic_id,user_id,text) values($1,$2,'bypass')", [city,bob]), /permission denied/);
    await assert.rejects(() => db.query("insert into qa_room_members(user_id,room_id) values($1,$2)", [bob,city]), /permission denied/);
  });
  const eventThread = await asUser(alice, () => rooms("create_thread", { room_id: eventRoom, title: "Meetup plan", text: "A practical event question" }));
  await db.exec("update events set start_date=current_date-10,end_date=current_date-8 where id=1");
  await asUser(alice, async () => {
    assert.equal((await rooms("room", { room_id: eventRoom })).room.closed, true);
    await assert.rejects(() => rooms("send", { room_id: eventRoom, thread_id: eventThread.thread_id, text: "Expired event" }), /room_closed/);
  });
  await asUser(ca, async () => {
    const second = await rooms("create_thread", { room_id: city, title: "A second discussion", text: "Another useful question" });
    await rooms("pin", { room_id: city, thread_id: discussion, pinned: true });
    await rooms("pin", { room_id: city, thread_id: second.thread_id, pinned: false });
    assert((await rooms("room", { room_id: city })).threads.find(thread => thread.id === discussion).pinned,
      "Unpinning an unrelated discussion must preserve the current pin");
    await rooms("pin", { room_id: city, thread_id: second.thread_id, pinned: true });
    const pins = (await rooms("room", { room_id: city })).threads.filter(thread => thread.pinned);
    assert.deepEqual(pins.map(thread => thread.id), [second.thread_id]);
  });
  await asUser(ca, async () => {
    const cityRooms = await rooms("list", { filter: "city" });
    assert(cityRooms.rooms.some(room => room.id === city));
    assert(!cityRooms.rooms.some(room => room.id === eventRoom));
    assert(cityRooms.cities.includes("copenhagen"));
    assert((await rooms("list", { search: "A practical question" })).rooms.some(room => room.id === city));
  });
  await db.exec("create table if not exists public.qa_blocked_items(target_type text,target_id text)");
  await db.query("insert into qa_blocked_items(target_type,target_id) values('community-message',$1)",[rootMessage.id]);
  await asUser(ca, async () => {
    assert(!(await rooms("messages", { room_id:city,thread_id:discussion })).messages.some(message => message.id === rootMessage.id));
  });
  await db.query("insert into qa_blocked_items(target_type,target_id) values('community-topic',$1)",[city]);
  await asUser(ca, async () => {
    assert(!(await rooms("list")).rooms.some(room => room.id===city));
    await assert.rejects(() => rooms("room", { room_id:city }), /unavailable/);
  });
  await db.exec("set role anon");
  await assert.rejects(() => rooms("list"), /permission denied/);
  await db.exec("reset role");
  console.log("Community Rooms v2 PostgreSQL checks passed.");
} finally {
  await db.close();
}
