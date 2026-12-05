import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const source = (await read("src/lib/memberAtlasCollections.js")).replace(/^import .*;\r?\n/gm, "").replace(/^export /gm, "");
const { normalizeAtlasCollections, loadAtlasCollections, saveAtlasCollections } = new Function("supabase", source + "\nreturn {normalizeAtlasCollections,loadAtlasCollections,saveAtlasCollections};")({});
const alice = "10000000-0000-0000-0000-000000000001";
const bob = "10000000-0000-0000-0000-000000000002";
const document = { collections: [{ id: "weekend", name: " Copenhagen after dark ", itemIds: ["84", "event-seed-special", "84"] }], notes: { "84": "A friend's recommendation", "event-7": "" } };
const expected = { collections: [{ id: "weekend", name: "Copenhagen after dark", itemIds: ["84", "event-seed-special"] }], notes: { "84": "A friend's recommendation" }, followedCities: [] };
assert.deepEqual(normalizeAtlasCollections(document), expected);
const followed = normalizeAtlasCollections({ ...document, followedCities: [" Copenhagen ", "san_jose", "copenhagen"] });
assert.deepEqual(followed.followedCities, ["copenhagen", "san-jose"]);
assert.deepEqual(followed.collections, expected.collections, "Following a city preserves collection membership");
assert.deepEqual(followed.notes, expected.notes, "Following a city preserves private notes");
for (const cities of [null, "copenhagen", ["../berlin"], [""], [42], Array.from({ length: 25 }, (_, i) => `city-${i}`)]) assert.throws(() => normalizeAtlasCollections({ ...document, followedCities: cities }), /atlas_collections_invalid/);
assert.deepEqual(document.collections[0].itemIds, ["84", "event-seed-special", "84"], "Normalization cannot mutate a UI draft");
for (const bad of [null, { collections: [], notes: {}, extra: true }, { collections: [{ id: "x", name: "", itemIds: [] }], notes: {} }, { collections: [...document.collections, ...document.collections], notes: {} }, { collections: [], notes: { "84": "x".repeat(501) } }, { collections: [{ id: "x", name: "Valid", itemIds: ["https://example.test"] }], notes: {} }]) assert.throws(() => normalizeAtlasCollections(bad), /atlas_collections_invalid/);
assert.equal((await loadAtlasCollections("bad")).error.code, "atlas_collections_invalid");

function clientFixture(initial = null, forcedError = null) {
  let row = initial;
  const calls = [];
  return {
    calls,
    from(table) {
      assert.equal(table, "member_atlas_collections");
      let action = "read", payload;
      const filters = {};
      const query = {
        select() { return query; },
        eq(key, value) { filters[key] = value; return query; },
        insert(value) { action = "insert"; payload = value; return query; },
        update(value) { action = "update"; payload = value; return query; },
        async maybeSingle() {
          calls.push({ action, filters, payload });
          if (forcedError) return { error: forcedError, data: null };
          if (action === "insert") {
            if (row) return { error: { code: "23505" }, data: null };
            row = { ...payload }; return { data: row, error: null };
          }
          if (action === "update") {
            if (!row || row.user_id !== filters.user_id || row.revision !== filters.revision) return { data: null, error: null };
            row = { ...row, ...payload }; return { data: row, error: null };
          }
          return { data: row?.user_id === filters.user_id ? row : null, error: null };
        },
      };
      return query;
    },
  };
}
const client = clientFixture();
assert.deepEqual((await loadAtlasCollections(alice, { client })).data, { collections: [], notes: {}, followedCities: [] });
assert.equal((await saveAtlasCollections(alice, document, { client, revision: 0 })).revision, 1);
assert.equal((await saveAtlasCollections(alice, expected, { client, revision: 0 })).conflict, true);
assert.equal((await saveAtlasCollections(alice, followed, { client, revision: 1 })).revision, 2);
assert.equal((await saveAtlasCollections(alice, { collections: [], notes: {} }, { client, revision: 1 })).conflict, true);
assert.equal((await loadAtlasCollections(alice, { client })).revision, 2);
assert.deepEqual((await loadAtlasCollections(alice, { client })).data, followed, "Followed cities survive cloud save/reload together with notes and lists");
assert.equal((await loadAtlasCollections(alice, { client: clientFixture(null, { code: "PGRST205" }) })).unavailable, true);
assert.equal((await loadAtlasCollections(alice, { client: clientFixture(null, { code: "57014" }) })).unavailable, false, "Do not disguise genuine errors as absent schema");

// Test the real hook's effects and promises, using only React scheduling and
// transport adapters. This exposes delayed-account races without browser auth.
const hookSource = (await read("src/features/favorites/useAtlasCollections.js")).replace(/^import .*;\r?\n/gm, "").replace(/^export /gm, "");
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
function hookHarness() {
  const slots = [], pendingEffects = [];
  const loads = [], saves = [];
  let index = 0, owner = alice, enabled = true, current;
  const same = (a, b) => a && a.length === b.length && a.every((value, i) => value === b[i]);
  const react = {
    useState(initial) { const i = index++; if (!slots[i]) slots[i] = { value: typeof initial === "function" ? initial() : initial }; return [slots[i].value, (value) => { slots[i].value = typeof value === "function" ? value(slots[i].value) : value; }]; },
    useRef(initial) { const i = index++; return slots[i] || (slots[i] = { current: initial }); },
    useCallback(fn, deps) { const i = index++; if (!slots[i] || !same(slots[i].deps, deps)) slots[i] = { deps, fn }; return slots[i].fn; },
    useEffect(fn, deps) { const i = index++; if (!slots[i] || !same(slots[i].deps, deps)) { const previous = slots[i]; slots[i] = { deps }; pendingEffects.push(() => { previous?.cleanup?.(); slots[i].cleanup = fn(); }); } },
  };
  const fn = new Function(...Object.keys(react), "EMPTY_ATLAS_COLLECTIONS", "loadAtlasCollections", "saveAtlasCollections", hookSource + "\nreturn useAtlasCollections;")(...Object.values(react), { collections: [], notes: {} }, (id) => { const task = deferred(); loads.push({ id, ...task }); return task.promise; }, (id, value, options) => { const task = deferred(); saves.push({ id, value, options, ...task }); return task.promise; });
  const render = () => { index = 0; current = fn(owner, enabled); return current; };
  return { render, loads, saves, flush() { pendingEffects.splice(0).forEach((fn) => fn()); return render(); }, switch(id, active = true) { owner = id; enabled = active; return render(); } };
}
const hook = hookHarness();
hook.render(); hook.flush(); await Promise.resolve();
hook.loads[0].resolve({ data: expected, revision: 2, error: null, unavailable: false }); await Promise.resolve();
assert.deepEqual(hook.render().data, expected);
const edit = { collections: [], notes: { "84": "Changed note" } };
const firstSave = hook.render().updateDocument(edit);
assert.equal(await hook.render().updateDocument(edit), false, "Concurrent click must not send a stale second write");
assert.equal(hook.saves.length, 1);
assert.equal(hook.switch(bob).data.notes["84"], undefined, "Old account data must disappear before effects run");
hook.flush(); await Promise.resolve();
hook.saves[0].resolve({ data: edit, revision: 3, error: null, unavailable: false });
assert.equal(await firstSave, false, "Old owner response must be ignored");
hook.loads[1].resolve({ data: { collections: [], notes: {} }, revision: 0, error: null, unavailable: false }); await Promise.resolve();
assert.equal(hook.render().data.notes["84"], undefined);
const pending = hook.render().updateDocument(edit);
hook.saves[1].resolve({ data: null, revision: null, error: { code: "atlas_collections_conflict" }, unavailable: false, conflict: true });
assert.equal(await pending, false);
assert.deepEqual(hook.render().data, { collections: [], notes: {} }, "Failed/conflicting write cannot replace confirmed data");
assert.equal(await hook.render().updateDocument(edit), false, "After a conflict require an explicit reload before editing again");
assert.equal(hook.switch(bob, false).data.notes["84"], undefined);

// Apply the actual schema twice in isolated PostgreSQL/WASM and test privileges,
// ownership, payload bounds and the optimistic revision predicate.
const { PGlite } = await import("../node_modules/.cache/privacy-test-runtime/package/dist/index.js");
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth,public to anon,authenticated;
grant execute on function auth.uid() to anon,authenticated;
insert into auth.users values('${alice}'),('${bob}');`);
const sql = await read("supabase/member-atlas-collections-v1.sql");
await db.exec(sql); await db.exec(sql);
const upgrade = await read("supabase/member-atlas-followed-cities-v2.sql");
const validator = (script) => script.match(/create or replace function public\.qa_valid_atlas_collections[\s\S]*?\$\$;/)[0];
assert.equal(validator(upgrade), validator(sql), "Fresh installs and additive upgrades use the same validator");
const legacyDocument = { collections: expected.collections, notes: expected.notes };
await db.query("insert into member_atlas_collections(user_id,document) values($1,$2)", [alice, legacyDocument]);
const beforeUpgrade = (await db.query("select document,revision,created_at,updated_at from member_atlas_collections where user_id=$1", [alice])).rows[0];
await db.exec(upgrade); await db.exec(upgrade);
assert.deepEqual((await db.query("select document,revision,created_at,updated_at from member_atlas_collections where user_id=$1", [alice])).rows[0], beforeUpgrade, "Upgrade must not rewrite existing documents or bump revisions");
assert.deepEqual(normalizeAtlasCollections(beforeUpgrade.document), expected, "Legacy documents acquire an empty followed-city list only on client normalization");
await db.query("delete from member_atlas_collections where user_id=$1", [alice]);
async function asUser(id, action) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${id}',false);`);
  try { return await action(); } finally { await db.exec("reset role"); }
}
try {
  await asUser(alice, async () => {
    await db.query("insert into member_atlas_collections(user_id,document) values($1,$2)", [alice, expected]);
    assert.equal((await db.query("select revision from member_atlas_collections")).rows[0].revision, 1);
    assert.equal((await db.query("update member_atlas_collections set document=$1 where user_id=$2 and revision=1 returning revision", [edit, alice])).rows[0].revision, 2);
    assert.equal((await db.query("update member_atlas_collections set document=$1 where user_id=$2 and revision=1 returning revision", [expected, alice])).rows.length, 0);
    const stored = await db.query("update member_atlas_collections set document=$1 where user_id=$2 returning document", [followed, alice]);
    assert.deepEqual(stored.rows[0].document, followed);
    await assert.rejects(() => db.query("update member_atlas_collections set user_id=$1 where user_id=$2", [bob, alice]), /row-level security/);
    for (const bad of [{ collections: [], notes: { "84": "x".repeat(501) } }, { collections: [{ id: "x", name: "", itemIds: [] }], notes: {} }, { collections: [], notes: {}, extra: true }]) await assert.rejects(() => db.query("update member_atlas_collections set document=$1 where user_id=$2", [bad, alice]), /check constraint/);
    for (const cities of [null, "copenhagen", ["../berlin"], ["Copenhagen"], ["san_jose"], ["copenhagen", "copenhagen"], Array.from({ length: 25 }, (_, i) => `city-${i}`)]) await assert.rejects(() => db.query("update member_atlas_collections set document=$1 where user_id=$2", [{ ...legacyDocument, followedCities: cities }, alice]), /check constraint/);
  });
  await asUser(bob, async () => {
    assert.equal((await db.query("select * from member_atlas_collections")).rows.length, 0);
    assert.equal((await db.query("update member_atlas_collections set document=$1 where user_id=$2 returning user_id", [edit, alice])).rows.length, 0);
    assert.equal((await db.query("delete from member_atlas_collections where user_id=$1 returning user_id", [alice])).rows.length, 0);
    await assert.rejects(() => db.query("insert into member_atlas_collections(user_id) values($1)", [alice]), /row-level security/);
  });
  await db.exec("set role anon");
  await assert.rejects(() => db.query("select * from member_atlas_collections"), /permission denied/);
  await db.exec("reset role");
  await db.query("delete from auth.users where id=$1", [alice]);
  assert.equal((await db.query("select * from member_atlas_collections")).rows.length, 0, "Account deletion cascades private collections");
} finally { await db.close(); }
console.log("Atlas collections: data bounds, safe revision writes, account-switch and stale-response isolation, failure feedback, actual RLS and account-delete cleanup passed.");
