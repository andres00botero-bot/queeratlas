import { buildCalendarReminderSchedule } from "./calendarReminderSchedule.js";

const ACTIVE_STATUSES = ["pending", "sending", "sent"];

export async function loadEventReminderModes({ client, userId } = {}) {
  if (!userId) return { modes: {}, error: null };
  try {
    const { data, error } = await client.from("member_calendar_reminders")
      .select("entry_client_id,mode,scheduled_for,status")
      .eq("user_id", userId).in("status", ACTIVE_STATUSES)
      .order("updated_at", { ascending: true });
    if (error) return { modes: {}, error };
    const modes = {};
    for (const reminder of data || []) {
      const eventId = String(reminder.entry_client_id || "").match(/^event-(.+)$/)?.[1];
      if (eventId && ["day_before", "day_of"].includes(reminder.mode)) modes[eventId] = reminder.mode;
    }
    return { modes, error: null };
  } catch (error) { return { modes: {}, error }; }
}

export async function saveEventReminder({ client, userId, event, mode, going = false, timeZone = "UTC" } = {}) {
  let cleared = false;
  const safeId = String(event?.id || "").trim();
  const fail = (error) => ({ error, mode: cleared ? "off" : null, cleared });
  if (!userId || !safeId) return fail(new Error("reminder_invalid_member_or_event"));
  if (!["off", "day_before", "day_of"].includes(mode)) return fail(new Error("reminder_invalid_mode"));
  const clientId = `event-${safeId}`;
  try {
    // Validate before touching an existing reminder; a bad date must not erase it.
    const schedule = mode === "off" ? null : buildCalendarReminderSchedule({ event, mode, timeZone });
    const { error: clearError } = await client.from("member_calendar_reminders").delete()
      .eq("user_id", userId).eq("entry_client_id", clientId);
    if (clearError) return fail(clearError);
    cleared = true;
    if (mode === "off") return { error: null, mode: "off", cleared };
    const { error: entryError } = await client.from("member_calendar_entries").upsert({
      user_id: userId, client_id: clientId, source_type: "event", source_id: safeId,
      status: going ? "going" : "saved", title: String(event.name || "Saved event").slice(0, 300),
      city: event.city || null, date_key: schedule.dateKey, time_value: null,
      payload: { eventId: safeId, reminderTimeZone: schedule.timeZone, endDate: event.end_date || event.endDate || schedule.dateKey, eventStatus: event.event_status || "scheduled" }, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,client_id" });
    if (entryError) return fail(entryError);
    const { error: reminderError } = await client.from("member_calendar_reminders").upsert({
      user_id: userId, entry_client_id: clientId, mode,
      scheduled_for: schedule.scheduledFor, status: "pending", attempt_count: 0,
      delivered_at: null, last_error: null, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,entry_client_id,mode" });
    if (reminderError) return fail(reminderError);
    return { error: null, mode, cleared, schedule };
  } catch (error) { return fail(error); }
}
