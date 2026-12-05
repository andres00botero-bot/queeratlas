import assert from "node:assert/strict";
import { buildCalendarReminderSchedule, calendarEventDateKey } from "../src/lib/calendarReminderSchedule.js";
import { deliverCalendarReminder, privateCalendarPayload } from "../supabase/functions/send-calendar-reminders/reminderDelivery.js";

const now = Date.parse("2027-03-01T00:00:00Z");
const schedule = (date, mode, timeZone) => buildCalendarReminderSchedule({ event: { date }, mode, timeZone, now });
assert.equal(schedule("2027-03-28", "day_of", "Europe/Stockholm").scheduledFor, "2027-03-28T07:00:00.000Z");
assert.equal(schedule("2027-03-28", "day_before", "Europe/Stockholm").scheduledFor, "2027-03-27T08:00:00.000Z", "Day before crosses DST using civil date, not 24 hours");
assert.equal(schedule("2027-11-07", "day_of", "America/New_York").scheduledFor, "2027-11-07T14:00:00.000Z");
assert.equal(schedule("2027-05-01T00:00:00+14:00", "day_of", "Asia/Kathmandu").scheduledFor, "2027-05-01T03:15:00.000Z");
assert.equal(calendarEventDateKey({ date: "2027-02-30" }), "");
assert.throws(() => schedule("2027-03-28", "hour_before", "UTC"), /reminder_invalid_mode/);
assert.throws(() => schedule("2027-03-28", "day_of", "invalid"), /reminder_invalid_timezone/);
assert.throws(() => schedule("2026-03-28", "day_of", "UTC"), /reminder_time_passed/);

const reminder = { id: "r1", user_id: "owner", entry_client_id: "event-7", scheduled_for: "2027-03-01T00:00:00.000Z", attempt_count: 1 };
function fixture(overrides = {}) {
  const rows = {
    member_calendar_entries: [{ user_id: "owner", client_id: "event-7", source_type: "event", source_id: "7", date_key: "2027-03-01", status: "saved", title: "Private venue", city: "Private city" }],
    member_favorites: [{ user_id: "owner", favorite_id: "event-7" }],
    events: [{ id: "7", date: "2027-03-01" }],
    member_push_subscriptions: [{ id: "s1", user_id: "owner", active: true, calendar_enabled: true, endpoint: "https://push.invalid/test", p256dh: "public", auth_key: "secret" }],
    member_calendar_reminders: [{ ...reminder, status: "sending" }],
    ...overrides,
  };
  const calls = [];
  const client = { from(table) {
    const filters = []; let patch;
    const run = () => {
      calls.push({ table, patch, filters: [...filters] });
      const selected = rows[table].filter((row) => filters.every(([key, value]) => String(row[key]) === String(value)));
      if (patch) selected.forEach((row) => Object.assign(row, patch));
      return { data: selected, error: null };
    };
    const query = {
      select() { return this; },
      update(value) { patch = value; return this; },
      eq(key, value) { filters.push([key, value]); return this; },
      async maybeSingle() { const result = run(); return { ...result, data: result.data[0] || null }; },
      then(resolve, reject) { return Promise.resolve(run()).then(resolve, reject); },
    };
    return query;
  } };
  return { rows, client, calls };
}
async function check(overrides, sendPush = async () => {}) {
  const setup = fixture(overrides); let sent = 0;
  const result = await deliverCalendarReminder({ reminder, client: setup.client, now, sendPush: async (...args) => { sent += 1; await sendPush(...args); } });
  return { ...setup, sent, result };
}
let checked = await check({}, async (_subscription, raw) => {
  const payload = JSON.parse(raw);
  assert.deepEqual(payload, privateCalendarPayload("r1"));
  assert.ok(!raw.includes("Private venue") && !raw.includes("Private city"));
});
assert.equal(checked.result, "sent");
assert.equal(checked.rows.member_calendar_reminders[0].status, "sent");
for (const overrides of [
  { member_calendar_entries: [] },
  { member_calendar_entries: [{ user_id: "owner", client_id: "event-7", status: "cancelled" }] },
  { member_favorites: [] },
  { events: [] },
  { events: [{ id: "7", date: "2027-03-02" }] },
  { member_push_subscriptions: [] },
  { member_push_subscriptions: [{ id: "s1", user_id: "owner", active: true, calendar_enabled: false }] },
  { member_calendar_reminders: [{ ...reminder, status: "cancelled" }] },
]) {
  checked = await check(overrides);
  assert.equal(checked.sent, 0, "Cancelled, removed, changed and unsubscribed entries cannot dispatch");
  assert.equal(checked.result, "cancelled");
}
checked = await check({ member_push_subscriptions: [{ id: "s1", user_id: "owner", active: true, calendar_enabled: false }] });
assert.equal(checked.rows.member_push_subscriptions[0].active, true, "Calendar opt-out must not disable direct-message push");
checked = await check({}, async () => { throw Object.assign(new Error("expired endpoint with sensitive metadata"), { statusCode: 410 }); });
assert.equal(checked.rows.member_push_subscriptions[0].active, false);
assert.equal(checked.rows.member_calendar_reminders[0].status, "failed");
checked = await check({}, async () => { throw new Error("transient network failure containing endpoint"); });
assert.equal(checked.rows.member_calendar_reminders[0].status, "pending");
assert.equal(checked.rows.member_calendar_reminders[0].last_error, "Push delivery unavailable");
checked = await check({ member_push_subscriptions: [
  { id: "s1", user_id: "owner", active: true, calendar_enabled: true }, { id: "s2", user_id: "owner", active: true, calendar_enabled: true },
] }, async (subscription) => { if (subscription.id === "s2") throw new Error("one device failed"); });
assert.equal(checked.rows.member_calendar_reminders[0].status, "sent", "Partial success must not resend to a device already alerted");
checked = fixture();
assert.equal(await deliverCalendarReminder({ reminder, client: checked.client, now: now + 3600001, sendPush: () => { throw new Error("Must never send expired reminder"); } }), "cancelled");
checked = fixture();
await deliverCalendarReminder({ reminder: { ...reminder, attempt_count: 3 }, client: checked.client, now, sendPush: () => { throw new Error("last attempt"); } });
assert.equal(checked.rows.member_calendar_reminders[0].status, "failed");
console.log("Calendar reminders: civil-date and DST scheduling; private payload; missing/cancelled/unsaved/rescheduled guards; expiry, bounded retries and partial-success deduplication passed.");
