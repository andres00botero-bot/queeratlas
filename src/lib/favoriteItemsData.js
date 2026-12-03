import { supabase } from "./supabase";
import { mergeSeedEventsAsync } from "./seedMerge";

// The profile needs only this member's saved items, never the global atlas.
export async function fetchFavoriteItems(favoriteIds = [], { client = supabase, mergeEvents = mergeSeedEventsAsync } = {}) {
  const ids = [...new Set(favoriteIds.map(String))];
  const placeIds = ids.filter((id) => /^\d+$/.test(id));
  const eventIds = ids.filter((id) => id.startsWith("event-")).map((id) => id.slice(6));
  const errors = [];
  const read = async (table, selectedIds) => {
    const rows = [];
    for (let offset = 0; offset < selectedIds.length; offset += 100) {
      const { data, error } = await client.from(table).select("*").in("id", selectedIds.slice(offset, offset + 100));
      if (error) errors.push(error);
      else rows.push(...(data || []));
    }
    return rows;
  };
  const [places, databaseEvents] = await Promise.all([
    read("places", placeIds),
    read("events", eventIds.filter((id) => /^\d+$/.test(id))),
  ]);
  const events = eventIds.length ? await mergeEvents(databaseEvents) : [];
  const selectedEvents = new Set(eventIds);
  return { places, events: events.filter((event) => selectedEvents.has(String(event.id))), error: errors[0] || null };
}
