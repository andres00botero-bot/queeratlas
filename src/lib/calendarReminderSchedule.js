// Calendar dates are civil dates, not UTC instants. Keep the date typed by the
// event editor and use an explicit reminder timezone (shown alongside the UI).
export function calendarEventDateKey(event = {}) {
  const dateKey = String(event.date || event.date_key || "").match(/^\d{4}-\d{2}-\d{2}/)?.[0] || "";
  if (!dateKey) return "";
  const parsed = new Date(`${dateKey}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateKey ? dateKey : "";
}

export function buildCalendarReminderSchedule({ event = {}, mode, timeZone = "UTC", now = Date.now() } = {}) {
  const dateKey = calendarEventDateKey(event);
  if (!dateKey) throw new Error("reminder_invalid_date");
  if (!["day_before", "day_of"].includes(mode)) throw new Error("reminder_invalid_mode");
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    });
  } catch {
    throw new Error("reminder_invalid_timezone");
  }
  const targetDay = new Date(`${dateKey}T12:00:00Z`);
  if (mode === "day_before") targetDay.setUTCDate(targetDay.getUTCDate() - 1);
  const targetDateKey = targetDay.toISOString().slice(0, 10);
  const desired = Date.parse(`${targetDateKey}T09:00:00Z`);
  let instant = desired;
  // Resolve the IANA offset at the actual target day, including DST changes and
  // fractional offsets. 09:00 avoids normal overnight DST gaps/overlaps.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const values = Object.fromEntries(formatter.formatToParts(new Date(instant)).map(({ type, value }) => [type, value]));
    const represented = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute), Number(values.second));
    const adjustment = desired - represented;
    if (!adjustment) break;
    instant += adjustment;
  }
  if (!Number.isFinite(instant) || instant <= Number(now)) throw new Error("reminder_time_passed");
  return { dateKey, timeValue: null, scheduledFor: new Date(instant).toISOString(), timeZone, mode };
}
