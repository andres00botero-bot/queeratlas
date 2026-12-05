import { toLocalePath } from "./i18n/localeRouting.js";
import { normalizeEventStatus } from "../features/events/eventStatus.js";

export const CALENDAR_FAVORITES_CHANGED = "qa:favorites-changed";
const pendingReads = new WeakMap();

export function calendarEventFavoriteId(event) {
  const id = String(event?.id ?? "").trim();
  return id ? `event-${id}` : "";
}

export function eventCalendarDate(event = {}) {
  if (["date_tba", "postponed"].includes(normalizeEventStatus(event))) return "";
  const date = String(event.startDate || event.start_date || event.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const parsed = new Date(`${date}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : "";
}

export function calendarEventHref(event, locale = "en") {
  const date = eventCalendarDate(event);
  const id = String(event?.id ?? "").trim();
  if (!date || !id) return "";
  return toLocalePath(`/favorites?tab=calendar&date=${date}&event=${encodeURIComponent(id)}`, locale);
}

async function getClient(client) {
  return client || (await import("./supabase.js")).supabase;
}

// Only concurrent reads are shared. Remounting never treats an old account cache as proof.
export async function loadCalendarEventFavorites(userId, { client } = {}) {
  if (!userId) return { ok: false, favoriteIds: [], error: "unauthenticated" };
  let db;
  try { db = await getClient(client); }
  catch (error) { return { ok: false, favoriteIds: [], error }; }
  let owners = pendingReads.get(db);
  if (!owners) { owners = new Map(); pendingReads.set(db, owners); }
  if (owners.has(userId)) return owners.get(userId);
  const request = (async () => {
    try {
      const { data, error } = await db.from("member_favorites").select("favorite_id").eq("user_id", userId);
      return error ? { ok: false, favoriteIds: [], error } : { ok: true, favoriteIds: (data || []).map((row) => String(row.favorite_id)) };
    } catch (error) { return { ok: false, favoriteIds: [], error }; }
  })();
  owners.set(userId, request);
  try { return await request; } finally { owners.delete(userId); }
}

export async function saveCalendarEvent(event, userId, { client } = {}) {
  const favoriteId = calendarEventFavoriteId(event);
  const date = eventCalendarDate(event);
  if (!userId) return { ok: false, error: "unauthenticated" };
  if (!favoriteId || !date) return { ok: false, error: "date-unconfirmed" };
  try {
    const db = await getClient(client);
    // Seed events have no numeric events-table row. Keep their public calendar
    // snapshot so opt-in day summaries include them as well.
    if (!/^\d+$/.test(String(event.id))) {
      const { error: snapshotError } = await db.from("member_calendar_entries").upsert({
        user_id: userId, client_id: favoriteId, source_type: "event", source_id: String(event.id),
        status: "saved", title: String(event.name || "Event").slice(0, 300), city: event.city || null,
        date_key: date, payload: { endDate: event.end_date || event.endDate || date, eventStatus: event.event_status || "scheduled" },
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,client_id" });
      if (snapshotError) return { ok: false, error: snapshotError };
    }
    const { error } = await db.from("member_favorites").insert([{ user_id: userId, favorite_id: favoriteId }]);
    if (error && String(error.code) !== "23505") return { ok: false, error };
    // Both new writes and uniqueness conflicts must resolve to this member's visible row.
    const confirmed = await db.from("member_favorites").select("favorite_id").eq("user_id", userId).eq("favorite_id", favoriteId).maybeSingle();
    if (confirmed.error || confirmed.data?.favorite_id !== favoriteId) return { ok: false, error: confirmed.error || "save-unconfirmed" };
    return { ok: true, favoriteId, date };
  } catch (error) { return { ok: false, error }; }
}

// Run only after confirmation and after the component checks the current account.
export function publishCalendarEventSave(event, userId) {
  if (typeof window === "undefined") return;
  const favoriteId = calendarEventFavoriteId(event);
  try {
    if (window.localStorage.getItem("qa_private_cache_owner") === userId) {
      const parseArray = (key) => { try { const value = JSON.parse(window.localStorage.getItem(key) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } };
      const ids = parseArray("qa_favorites");
      const added = parseArray("qa_added");
      window.localStorage.setItem("qa_favorites", JSON.stringify([...new Set([...ids, favoriteId])]));
      if (!added.some((row) => row.id === favoriteId)) window.localStorage.setItem("qa_added", JSON.stringify([...added, { id: favoriteId, date: new Date().toISOString() }]));
    }
  } catch { /* A blocked browser cache does not undo the confirmed remote save. */ }
  window.dispatchEvent(new CustomEvent(CALENDAR_FAVORITES_CHANGED, { detail: { userId, favoriteId, eventId: String(event.id), saved: true, event: { id: event.id, name: event.name, city: event.city, date: event.date, end_date: event.end_date || event.endDate || null, time: event.time || "", hours: event.hours || "", event_status: event.event_status || "scheduled" } } }));
}
