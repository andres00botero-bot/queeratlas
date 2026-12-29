import { mergeSeedEventsAsync } from "./seedMerge.js";
import { isEventStatusDiscoverable } from "../features/events/eventStatus.js";
import { calendarDate, calendarEntryTime } from "../features/favorites/calendar/calendarWorkspaceLogic.js";
import { isPubliclyVisible } from "./publicationVisibility.js";

export function calendarDiscoveryInput(body) {
  const city = String(body?.city || "");
  const date = calendarDate(body?.date);
  const search = String(body?.search || "").trim().slice(0, 80);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(city) || city.length > 80 || !date || date !== body.date) throw new Error("invalid_search");
  return { city, date, search };
}

export async function discoverCalendarEvents(city, date, { client, mergeEvents = mergeSeedEventsAsync } = {}) {
  calendarDiscoveryInput({ city, date });
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const aliases = [...new Set([city, city.replaceAll("-", "_"), city.replaceAll("-", " ")])];
  const { data, error } = await client.from("events").select("id,name,city,date,end_date,event_status,hours,seo_quality_status")
    .in("city", aliases).lt("date", next.toISOString().slice(0, 10))
    .or(`date.gte.${date},end_date.gte.${date}`).order("date", { ascending: true }).limit(40);
  if (error) throw error;
  return (await mergeEvents(data || [])).filter((event) => {
    const start = calendarDate(event.date);
    const end = calendarDate(event.end_date || event.endDate) || start;
    return isPubliclyVisible(event) && aliases.includes(String(event.city).toLowerCase()) && event.name && start && start <= date && end >= date && isEventStatusDiscoverable(event);
  }).slice(0, 30).map((event) => ({ id: event.id, name: event.name, city, date: event.date, end_date: event.end_date || event.endDate || null, time: calendarEntryTime(event), event_status: event.event_status || "scheduled" }));
}
