import { mergeSeedEventsAsync } from "./seedMerge.js";
import { isUpcomingPublicEvent } from "../features/events/eventScope.js";

export function normalizeFollowedCityKeys(value) {
  if (!Array.isArray(value) || value.length > 24) throw new Error("invalid_cities");
  const keys = [...new Set(value)];
  if (keys.some((city) => typeof city !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(city) || city.length > 80)) throw new Error("invalid_cities");
  return keys;
}

export function requireKnownFollowedCities(cities, knownCities) {
  const keys = normalizeFollowedCityKeys(cities);
  const allowed = new Set(knownCities);
  if (keys.some((city) => !allowed.has(city))) throw new Error("unknown_city");
  return keys;
}

export async function fetchFollowedCityPreview(city, { client, today = new Date().toISOString().slice(0, 10), mergeEvents = mergeSeedEventsAsync } = {}) {
  normalizeFollowedCityKeys([city]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error("invalid_date");
  const aliases = [...new Set([city, city.replaceAll("-", "_"), city.replaceAll("-", " ")])];
  const { data, error } = await client.from("events")
    .select("id,name,city,date,end_date,event_status")
    .in("city", aliases)
    .or(`date.gte.${today},end_date.gte.${today}`)
    .order("date", { ascending: true }).limit(24);
  if (error) throw error;
  const merged = await mergeEvents(data || []);
  return merged.filter((event) => aliases.includes(String(event.city || "").toLowerCase()) && isUpcomingPublicEvent(event, today))
    .sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 3)
    .map((event) => ({ id: event.id, name: event.name, city, date: event.date, end_date: event.end_date || null }));
}
