import { calendarEventDateKey } from "./calendarReminderSchedule.js";

const PERSONAL_ID = /^personal-[a-zA-Z0-9_-]{1,100}$/;
const fail = (message) => new Error(message);
const text = (value, limit) => String(value || "").trim().slice(0, limit);
const timezone = (value = "UTC") => {
  new Intl.DateTimeFormat("en", { timeZone: value }).format();
  return value;
};

function personalFromRow(row) {
  return {
    id: row.client_id, title: row.title, type: row.payload?.type || "plan",
    date: row.date_key, time: row.time_value?.slice(0, 5) || "", city: row.city || "",
    notes: row.notes || "", reminderMode: row.payload?.reminderMode || "off", createdAt: row.created_at,
  };
}

export async function loadCalendarWorkspace(userId, { client } = {}) {
  const result = { personalEntries: [], goingByEventId: {}, digestEnabled: false, timeZone: "UTC", error: null };
  if (!userId) return result;
  try {
    const [entries, preference] = await Promise.all([
      client.from("member_calendar_entries").select("client_id,source_type,source_id,status,title,city,date_key,time_value,notes,payload,created_at")
        .eq("user_id", userId).in("source_type", ["personal", "event"]).order("created_at", { ascending: false }),
      client.from("member_calendar_digest_preferences").select("enabled,time_zone").eq("user_id", userId).maybeSingle(),
    ]);
    if (entries.error) throw entries.error;
    if (preference.error) throw preference.error;
    for (const row of entries.data || []) {
      if (row.source_type === "personal" && row.status !== "cancelled") result.personalEntries.push(personalFromRow(row));
      if (row.source_type === "event" && row.source_id) result.goingByEventId[row.source_id] = row.status === "going";
    }
    result.digestEnabled = preference.data?.enabled === true;
    result.timeZone = preference.data?.time_zone || "UTC";
    return result;
  } catch (error) { return { ...result, error }; }
}

export async function savePersonalEntry(userId, entry, { client } = {}) {
  try {
    if (!userId) throw fail("calendar_member_required");
    const id = entry?.id || `personal-${globalThis.crypto.randomUUID()}`;
    const date = calendarEventDateKey(entry);
    const title = text(entry?.title, 120);
    const time = text(entry?.time, 8);
    if (!PERSONAL_ID.test(id) || !date || !title || (time && !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time))) throw fail("calendar_invalid_personal_entry");
    const row = {
      user_id: userId, client_id: id, source_type: "personal", source_id: null, status: "saved",
      title, date_key: date, time_value: time || null, city: text(entry.city, 80) || null,
      notes: text(entry.notes, 500) || null,
      payload: { type: text(entry.type, 40) || "plan", reminderMode: "off" }, updated_at: new Date().toISOString(),
    };
    const { data, error } = await client.from("member_calendar_entries").upsert(row, { onConflict: "user_id,client_id" }).select().maybeSingle();
    if (error) throw error;
    if (!data) throw fail("calendar_save_not_confirmed");
    return { entry: personalFromRow(data), error: null };
  } catch (error) { return { entry: null, error }; }
}

export async function removePersonalEntry(userId, entryOrId, { client } = {}) {
  try {
    const id = typeof entryOrId === "string" ? entryOrId : entryOrId?.id;
    if (!userId || !PERSONAL_ID.test(id || "")) throw fail("calendar_invalid_personal_entry");
    const { error: reminderError } = await client.from("member_calendar_reminders").delete().eq("user_id", userId).eq("entry_client_id", id);
    if (reminderError) throw reminderError;
    const { error } = await client.from("member_calendar_entries").delete().eq("user_id", userId).eq("client_id", id).eq("source_type", "personal");
    if (error) throw error;
    return { error: null };
  } catch (error) { return { error }; }
}

export async function setGoing(userId, event, going, { client } = {}) {
  try {
    const id = text(event?.id, 100);
    const date = calendarEventDateKey(event);
    if (!userId || !id || !/^[a-zA-Z0-9_-]+$/.test(id) || !date || typeof going !== "boolean") throw fail("calendar_invalid_event");
    const { data, error } = await client.from("member_calendar_entries").upsert({
      user_id: userId, client_id: `event-${id}`, source_type: "event", source_id: id,
      status: going ? "going" : "saved", title: text(event.name || event.title || "Saved event", 300),
      city: text(event.city, 80) || null, date_key: date, updated_at: new Date().toISOString(),
      payload: { endDate: event.end_date || event.endDate || date, eventStatus: event.event_status || "scheduled" },
    }, { onConflict: "user_id,client_id" }).select("source_id,status").maybeSingle();
    if (error) throw error;
    if (!data) throw fail("calendar_save_not_confirmed");
    return { going: data.status === "going", error: null };
  } catch (error) { return { going: null, error }; }
}

export async function setDigestPreference(userId, { enabled, timeZone = "UTC" } = {}, { client } = {}) {
  try {
    if (!userId || typeof enabled !== "boolean") throw fail("calendar_invalid_digest_preference");
    const { data, error } = await client.from("member_calendar_digest_preferences").upsert({
      user_id: userId, enabled, time_zone: timezone(timeZone), updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" }).select("enabled,time_zone").maybeSingle();
    if (error) throw error;
    if (!data) throw fail("calendar_preference_not_confirmed");
    return { enabled: data.enabled, timeZone: data.time_zone, error: null };
  } catch (error) { return { enabled: null, error }; }
}
