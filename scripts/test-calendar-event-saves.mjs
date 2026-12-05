import assert from "node:assert/strict";
import { calendarEventFavoriteId, calendarEventHref, eventCalendarDate, loadCalendarEventFavorites, publishCalendarEventSave, saveCalendarEvent } from "../src/lib/calendarEventSaves.js";

const event = { id: 17, date: "2026-12-20" };
function client({ insertError = null, readError = null, row = { favorite_id: "event-17" } } = {}) {
  const calls = [];
  return { calls, from(table) {
    calls.push(["from", table]);
    return {
      async insert(rows) { calls.push(["insert", rows]); return { error: insertError }; },
      select(columns) {
        calls.push(["select", columns]);
        const query = { eq(key, value) { calls.push(["eq", key, value]); return query; }, async maybeSingle() { return { data: row, error: readError }; }, then(resolve) { return Promise.resolve({ data: row ? [row] : [], error: readError }).then(resolve); } };
        return query;
      },
    };
  } };
}
assert.equal(calendarEventFavoriteId(event), "event-17");
assert.equal(calendarEventFavoriteId({ id: 0 }), "event-0");
assert.equal(calendarEventHref(event, "fr"), "/fr/favorites?tab=calendar&date=2026-12-20&event=17");
assert.equal(calendarEventHref({ ...event, id: "seed/a & b" }, "de"), "/de/favorites?tab=calendar&date=2026-12-20&event=seed%2Fa%20%26%20b");
for (const date of ["", "2026-02-30", "2026-13-01", "not a date"]) assert.equal(eventCalendarDate({ date }), "");
assert.equal(eventCalendarDate({ ...event, event_status: "date_tba" }), "");
assert.equal(eventCalendarDate({ ...event, event_status: "postponed" }), "");
assert.equal(calendarEventHref({ id: 17 }), "");
let db = client();
assert.equal((await saveCalendarEvent(event, "member-a", { client: db })).ok, true);
assert.deepEqual(db.calls.filter(([kind]) => kind === "eq"), [["eq", "user_id", "member-a"], ["eq", "favorite_id", "event-17"]]);
db = client({ insertError: { code: "23505" } });
assert.equal((await saveCalendarEvent(event, "member-a", { client: db })).ok, true, "Conflict must be confirmed by an owner-scoped read");
db = client({ insertError: { code: "23505" }, row: null });
assert.equal((await saveCalendarEvent(event, "member-a", { client: db })).ok, false);
db = client({ insertError: { code: "42501" } });
assert.equal((await saveCalendarEvent(event, "member-a", { client: db })).ok, false);
assert.equal(db.calls.some(([kind]) => kind === "select"), false);
db = client({ readError: { code: "42501" } });
assert.equal((await saveCalendarEvent(event, "member-a", { client: db })).ok, false);
db = client();
assert.equal((await saveCalendarEvent(event, "", { client: db })).error, "unauthenticated");
assert.equal((await saveCalendarEvent({ id: 17 }, "member-a", { client: db })).error, "date-unconfirmed");
assert.equal(db.calls.length, 0, "Invalid saves must not write");
db = client();
await Promise.all([loadCalendarEventFavorites("member-a", { client: db }), loadCalendarEventFavorites("member-a", { client: db })]);
assert.equal(db.calls.filter(([kind]) => kind === "select").length, 1, "Mounted cards share a single pending owner read");

const storage = new Map([["qa_private_cache_owner", "member-b"], ["qa_favorites", JSON.stringify(["event-private-b"])]]);
const signals = [];
global.window = { localStorage: { getItem: (key) => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) }, dispatchEvent: (signal) => signals.push(signal) };
global.CustomEvent = class { constructor(type, options) { this.type = type; this.detail = options.detail; } };
publishCalendarEventSave(event, "member-a");
assert.deepEqual(JSON.parse(storage.get("qa_favorites")), ["event-private-b"], "Never merge another member's private cache");
storage.set("qa_private_cache_owner", "member-a");
storage.set("qa_favorites", "[]");
publishCalendarEventSave(event, "member-a");
assert.deepEqual(JSON.parse(storage.get("qa_favorites")), ["event-17"]);
assert.equal(signals.at(-1).detail.userId, "member-a");
assert.equal(signals.at(-1).detail.favoriteId, "event-17");
assert.equal(signals.at(-1).detail.saved, true);
assert.equal(signals.at(-1).detail.event.id, event.id);
assert.equal(Object.hasOwn(signals.at(-1).detail.event, "description"), false, "Only minimal public calendar fields are signalled");
delete global.window;
delete global.CustomEvent;
console.log("Calendar saves: confirmed insert/conflict, failure and anonymous guards, date/link validation, shared reads and account-scoped cache passed.");
