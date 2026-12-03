import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/lib/favoriteItemsData.js", import.meta.url), "utf8")
  .replace(/^import .*;\r?\n/gm, "")
  .replace("export async function fetchFavoriteItems", "async function fetchFavoriteItems");
const fetchFavoriteItems = new Function("supabase", "mergeSeedEventsAsync", source + "\nreturn fetchFavoriteItems;")({}, async (rows) => rows);
const calls = [];
const records = { places: [{ id: 12, name: "Saved venue", venue_intel: { access: "Step-free entrance" }, vibe_tags: ["sapphic"] }, { id: 99, name: "Other venue" }], events: [{ id: 8, name: "Saved event", date: "2027-01-01" }] };
const client = { from(table) { return { select(columns) { assert.equal(columns, "*"); return { async in(column, ids) { assert.equal(column, "id"); assert.ok(ids.length <= 100); calls.push({ table, ids }); return { data: (records[table] || []).filter((row) => ids.includes(String(row.id))), error: null }; } }; } }; } };

assert.deepEqual(await fetchFavoriteItems([], { client }), { places: [], events: [], error: null });
assert.equal(calls.length, 0, "Empty favorites must perform no atlas queries");
const result = await fetchFavoriteItems(["12", "12", "event-8", "event-seed-special"], {
  client,
  mergeEvents: async (rows) => [...rows, { id: "seed-special", name: "Saved seed event" }, { id: "unselected-seed" }],
});
assert.deepEqual(calls, [{ table: "places", ids: ["12"] }, { table: "events", ids: ["8"] }]);
assert.equal(result.places.length, 1);
assert.deepEqual(result.places[0].venue_intel, { access: "Step-free entrance" });
assert.deepEqual(result.places[0].vibe_tags, ["sapphic"]);
assert.deepEqual(result.events.map((row) => String(row.id)), ["8", "seed-special"]);
calls.length = 0;
await fetchFavoriteItems(Array.from({ length: 205 }, (_, i) => String(i + 1)), { client });
assert.deepEqual(calls.map((call) => call.ids.length), [100, 100, 5]);
const unavailable = new Error("Unavailable");
const failingClient = { from() { return { select() { return { async in() { return { data: null, error: unavailable }; } }; } }; } };
const failed = await fetchFavoriteItems(["12"], { client: failingClient });
assert.equal(failed.error, unavailable);
assert.deepEqual(failed.places, []);
console.log("Favorite item data: empty saves avoid queries; only saved IDs fetched; seeds/intelligence/tags retained; batching and error feedback verified.");
