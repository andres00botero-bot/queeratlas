import { upcomingPublicEvents } from "../features/events/eventScope.js";

export function normalizeHomeCity(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^queer\s+/i, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

export function selectCityNews(items, city) {
  const key = normalizeHomeCity(city);
  const sorted = [...items].sort((a, b) => {
    const time = item => Date.parse(item.createdAt || item.created_at || item.date || "") || 0;
    return time(b) - time(a) || String(b.id || "").localeCompare(String(a.id || ""));
  });
  const local = key && sorted.find(item => {
    const label = String(item.city || "").split(/\s+[–—-]\s+|,/)[0];
    return normalizeHomeCity(label) === key;
  });
  return local || sorted.find(item => normalizeHomeCity(item.city || "Global") === "global") || null;
}

export function buildHomeCityUpdates(payload, cities, today) {
  const project = (item, keys) => item ? Object.fromEntries(keys.filter(key => item[key] !== undefined).map(key => [key, item[key]])) : null;
  const events = new Map(), venues = new Map(), news = new Map();
  for (const event of upcomingPublicEvents(payload.events || [], today)) {
    const key = normalizeHomeCity(event.city);
    if (!events.has(key)) events.set(key, []);
    events.get(key).push(event);
  }
  const venueScore = place => (Number(place.reviewCount ?? place.review_count) || 0) * 100 + (Number(place.avgRating ?? place.avg_rating) || 0) * 10;
  for (const place of payload.places || []) {
    const key = normalizeHomeCity(place.city);
    if (!venues.has(key) || venueScore(place) > venueScore(venues.get(key))) venues.set(key, place);
  }
  const newsTime = item => Date.parse(item.createdAt || item.created_at || item.date || "") || 0;
  for (const article of [...(payload.worldNews || [])].sort((a, b) => newsTime(b) - newsTime(a))) {
    const key = normalizeHomeCity(String(article.city || "").split(/\s+[–—-]\s+|,/)[0]);
    if (!news.has(key)) news.set(key, article);
  }
  return Object.fromEntries(Object.keys(cities).map(city => {
    const key = normalizeHomeCity(city);
    const upcoming = (events.get(key) || []).sort((a, b) => Date.parse(a.date || a.start_date || a.startDate) - Date.parse(b.date || b.start_date || b.startDate)).slice(0, 2);
    return [city, {
      events: upcoming.map(event => project(event, ["id", "name", "city", "date", "start_date", "startDate", "end_date", "endDate", "event_status"])),
      news: project(news.get(key), ["id", "title", "city", "date", "createdAt", "created_at"]),
      venue: project(venues.get(key), ["id", "name", "city", "type"]),
    }];
  }));
}

export function resolveRequestCity(headers, cities) {
  let name = headers.get("x-vercel-ip-city") || "";
  try { name = decodeURIComponent(name); } catch { return ""; }
  const key = normalizeHomeCity(name.slice(0, 120));
  const exact = key && Object.keys(cities).find(city => normalizeHomeCity(city) === key || normalizeHomeCity(cities[city].title) === key);
  if (exact) return exact;
  const latitude = headers.get("x-vercel-ip-latitude");
  const longitude = headers.get("x-vercel-ip-longitude");
  if (!latitude?.trim() || !longitude?.trim()) return "";
  const lat = Number(latitude), lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return "";
  const radians = value => value * Math.PI / 180;
  let nearest = "", distance = 50;
  for (const [city, config] of Object.entries(cities)) {
    if (!Array.isArray(config.center) || config.center.length !== 2) continue;
    const [cityLng, cityLat] = config.center;
    const a = Math.sin(radians(cityLat - lat) / 2) ** 2 + Math.cos(radians(lat)) * Math.cos(radians(cityLat)) * Math.sin(radians(cityLng - lng) / 2) ** 2;
    const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
    if (km < distance) { nearest = city; distance = km; }
  }
  return nearest;
}
