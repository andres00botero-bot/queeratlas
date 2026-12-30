import "server-only";
import { fetchCachedEventRows, PUBLIC_EVENTS_CACHE_TAG } from "@/lib/server/publicEventCatalog";
import { mergeSeedEventsAsync } from "@/lib/seedMerge";
import { normalizeEventRange } from "@/features/events/eventFormatUtils";
import { mapGlobalEventRow } from "@/features/events/eventViewUtils";
import { isUpcomingPublicEvent } from "@/features/events/eventScope";

export { PUBLIC_EVENTS_CACHE_TAG };


function toCalendarEvent(event = {}) {
  const normalized = normalizeEventRange(event);
  return {
    id: normalized.id,
    name: normalized.name || "",
    city: normalized.city || "",
    date: normalized.date || "",
    start_date: normalized.startDate || "",
    end_date: normalized.endDate || "",
    location: normalized.location || "",
    ambassador_venue_id: normalized.ambassador_venue_id ?? null,
    venue_link_disabled: Boolean(normalized.venue_link_disabled),
    hours: normalized.hours || "",
    vibe: normalized.vibe || "",
    vibe_tags: Array.isArray(normalized.vibe_tags) ? normalized.vibe_tags : [],
    description: normalized.description || "",
    link: normalized.link || "",
    ticket_url: normalized.ticket_url || normalized.ticketUrl || "",
    event_status: normalized.event_status || "scheduled",
    source: normalized.source || "",
    lastChecked: normalized.lastChecked || normalized.last_checked || "",
    isGlobal: Boolean(normalized.isGlobal),
  };
}

async function loadPublicEventData() {
  const [eventsResult, globalResult] = await Promise.all([
    fetchCachedEventRows(),
    fetchCachedEventRows("global_events"),
  ]);

  const events = (await mergeSeedEventsAsync(eventsResult.data || []))
    .map((event) => normalizeEventRange(event))
    .filter((event) => isUpcomingPublicEvent(event))
    .map(toCalendarEvent);
  const globalEvents = (globalResult.data || [])
    .map(mapGlobalEventRow)
    .filter((event) => isUpcomingPublicEvent(event))
    .map(toCalendarEvent);

  return {
    events,
    globalEvents,
    partialData: Boolean(eventsResult.error || globalResult.error),
  };
}

export async function fetchPublicEventData() {
  // The calendar's month and “today” labels are rendered in public HTML.
  // Cache only source rows. Apply current-date filtering on every render,
  // including midnight, without downloading the catalogue again.
  return loadPublicEventData();
}
