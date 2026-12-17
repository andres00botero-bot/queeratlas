import { upcomingPublicEvents } from "../features/events/eventScope.js";

const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function isVenueEventsPilot(venue) {
  return normalize(venue?.city) === "copenhagen" && (normalize(venue?.name).includes("den anden side") || normalize(venue?.name) === "das");
}

export function eventBelongsToVenue(event, venue) {
  if (!venue?.id || normalize(event.city) !== normalize(venue.city)) return false;
  if (event.ambassador_venue_id != null) return String(event.ambassador_venue_id) === String(venue.id);
  const location = normalize(event.location);
  if (!location) return false;
  const address = normalize(venue.location || venue.address);
  if (address && address === location) return true;
  const names = [normalize(venue.name)];
  if (isVenueEventsPilot(venue)) names.push("den anden side", "das");
  return names.some(name => name.length >= 3 && ` ${location} `.includes(` ${name} `));
}

export function upcomingVenueEvents(events, venue, today) {
  return upcomingPublicEvents(events, today).filter(event => eventBelongsToVenue(event, venue))
    .sort((a, b) => String(a.start_date || a.date || a.startDate).localeCompare(String(b.start_date || b.date || b.startDate)) || String(a.id).localeCompare(String(b.id)));
}
