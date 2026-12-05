import assert from "node:assert/strict";
import { saveEventReminder, loadEventReminderModes } from "../src/lib/memberCalendarReminders.js";

function fixture(failAt = "") {
  const calls = [];
  const rows = [{ entry_client_id: "event-7", mode: "day_of", status: "sent" }, { entry_client_id: "personal-p1", mode: "day_of" }];
  const client = { from(table) {
    const call = { table, filters: [] }; calls.push(call);
    const query = {
      delete() { call.action = "delete"; return this; },
      select(columns) { call.action = "select"; call.columns = columns; return this; },
      upsert(row, options) { call.action = "upsert"; call.row = row; call.options = options; return this; },
      eq(key, value) { call.filters.push([key, value]); return this; },
      in(key, value) { call.filters.push([key, value]); return this; },
      order(key, value) { call.order = [key, value]; return this; },
      then(resolve, reject) {
        if (failAt === "throw") return Promise.reject(new Error("network")).then(resolve, reject);
        const error = failAt === `${table}:${call.action}` ? new Error("unavailable") : null;
        return Promise.resolve({ data: call.action === "select" ? rows : null, error }).then(resolve, reject);
      },
    }; return query;
  } };
  return { client, calls };
}
const event = { id: 7, name: "Fixture event", date: "2099-03-28", city: "Berlin" };
async function save(failAt, extra = {}) {
  const setup = fixture(failAt);
  return { ...setup, result: await saveEventReminder({ client: setup.client, userId: "owner", event, mode: "day_before", timeZone: "Europe/Berlin", ...extra }) };
}
let checked = await save();
assert.equal(checked.result.error, null);
assert.equal(checked.result.mode, "day_before");
assert.deepEqual(checked.calls.map(({ table, action }) => `${table}:${action}`), ["member_calendar_reminders:delete", "member_calendar_entries:upsert", "member_calendar_reminders:upsert"]);
assert.deepEqual(checked.calls[0].filters, [["user_id", "owner"], ["entry_client_id", "event-7"]]);
assert.equal(checked.calls[1].row.time_value, null, "Missing event times must not be invented");
assert.equal(checked.calls[2].row.status, "pending");
checked = await save("", { mode: "off", event: { id: 7 } });
assert.equal(checked.result.mode, "off");
assert.equal(checked.calls.length, 1, "Off removes all queued modes without requiring event date");
checked = await save("member_calendar_reminders:delete");
assert.equal(checked.result.cleared, false);
assert.equal(checked.result.mode, null);
assert.equal(checked.calls.length, 1);
for (const stage of ["member_calendar_entries:upsert", "member_calendar_reminders:upsert"]) {
  checked = await save(stage);
  assert.ok(checked.result.error);
  assert.equal(checked.result.mode, "off");
  assert.equal(checked.result.cleared, true);
}
for (const extra of [{ event: { id: 7, date: "invalid" } }, { event: { id: 7, date: "2000-01-01" } }, { mode: "hour_before" }, { userId: "" }]) {
  checked = await save("", extra);
  assert.ok(checked.result.error);
  assert.equal(checked.calls.length, 0);
}
checked = await save("throw");
assert.ok(checked.result.error);
assert.equal(checked.result.cleared, false);
const setup = fixture();
assert.deepEqual(await loadEventReminderModes({ client: setup.client, userId: "owner" }), { modes: { "7": "day_of" }, error: null });
assert.deepEqual(setup.calls[0].filters, [["user_id", "owner"], ["status", ["pending", "sending", "sent"]]]);
const failed = fixture("member_calendar_reminders:select");
assert.ok((await loadEventReminderModes({ client: failed.client, userId: "owner" })).error);
assert.deepEqual(await loadEventReminderModes({ client: null, userId: "" }), { modes: {}, error: null });
console.log("Member reminder helper: checked async replace/off, old-mode removal, scoped hydration, invalid scheduling and cleared failure states passed.");
