import { supabase } from "@/lib/supabase";
import { mergeSeedEventsAsync } from "@/lib/seedMerge";
import { unstable_cache } from "next/cache";
import { buildEventIntelFallback } from "@/lib/intelFallbacks";
import { normalizeVenueIntel } from "@/lib/venueIntel";
import { cityCoreConfig } from "@/lib/cityCore";
import { upcomingPublicEvents } from "@/features/events/eventScope";
import { getAtlasInventory } from "@/lib/atlasMetrics";
import { createPendingLoad } from "./pendingLoad.js";
import { normalizeHomeCity } from "./homePersonalization.js";
import { mapPublicNewsRow } from "./publicNewsData.js";
import { isPubliclyVisible } from "./publicationVisibility.js";

const HOME_DATA_REVALIDATE_SECONDS = 60;


const FEATURED_VENUE_INTEL_KEYS = [
  "queueWait",
  "bestNights",
  "crowdMix",
  "dressCode",
  "staffInclusivity",
];

function pickFeaturedVenue(places = []) {
  const candidates = (Array.isArray(places) ? places : [])
    .filter(isPubliclyVisible)
    .map((place) => {
      const intel = normalizeVenueIntel(place);
      const knownTopics = FEATURED_VENUE_INTEL_KEYS.filter((key) => intel[key]?.length >= 24);
      const sourceCount = intel.sourceUrls.length;
      const reviewCount = Number(place?.reviewCount ?? place?.review_count ?? 0) || 0;
      const rating = Number(place?.avgRating ?? place?.avg_rating ?? 0) || 0;
      const textDepth = knownTopics.reduce((total, key) => total + intel[key].length, 0);

      return {
        place,
        knownTopics: knownTopics.length,
        score:
          knownTopics.length * 10000 +
          Math.min(sourceCount, 12) * 500 +
          Math.min(reviewCount, 100) * 20 +
          Math.round(rating * 10) +
          Math.min(textDepth, 1600),
      };
    })
    .filter((candidate) => candidate.knownTopics >= 3)
    .sort((a, b) => b.score - a.score || String(a.place?.name || "").localeCompare(String(b.place?.name || "")));

  const featured = candidates[0]?.place;
  if (!featured) return null;

  return pickFields(featured, [
    "id",
    "name",
    "city",
    "type",
    "vibe",
    "description",
    "location",
    "venue_intel",
    "reviewCount",
    "review_count",
    "avgRating",
    "avg_rating",
  ]);
}

function splitLegacyVibe(description = "") {
  const raw = String(description || "");
  const match = raw.match(/^\[Vibe:\s*([^\]]+)\]\s*(?:\n\n)?([\s\S]*)$/i);
  if (!match) {
    return {
      vibe: "",
      description: raw,
    };
  }

  return {
    vibe: String(match[1] || "").trim(),
    description: String(match[2] || "").trim(),
  };
}

export function mapGlobalEventForSearch(row = {}) {
  const parsed = splitLegacyVibe(row.description || "");
  const startDate = String(row.start_date || row.date || "").slice(0, 10);
  const endDate = String(row.end_date || row.start_date || row.date || "").slice(0, 10);

  const event = {
    id: `global-${String(row.id || "")}`,
    name: String(row.name || "").trim(),
    city: "Global",
    description: parsed.description || "",
    vibe: String(row.vibe || parsed.vibe || "").trim(),
    date: startDate,
    start_date: startDate,
    end_date: endDate || startDate,
    event_status: row.event_status || "scheduled",
    location: String(row.location || "").trim(),
    link: String(row.link || "").trim(),
    isGlobal: true,
    seo_quality_status: row.seo_quality_status,
    status: row.status,
  };
  return { ...event, event_intel: buildEventIntelFallback(event) };
}

function buildHomePayload(summary, inventory, partialData = false) {
  const localUpdates = {};
  for (const key of Object.keys(cityCoreConfig)) {
    const update = summary.localUpdates?.[key] || Object.entries(summary.localUpdates || {}).find(([city]) => normalizeHomeCity(city) === normalizeHomeCity(key))?.[1];
    if (update) localUpdates[key] = { ...update, events: upcomingPublicEvents(update.events || []), news: update.news ? mapPublicNewsRow(update.news) : null };
  }
  return {
    events: [], places: [], localUpdates,
    citySignals: summary.citySignals || [],
    featuredVenue: pickFeaturedVenue(summary.featuredCandidates || []),
    worldNews: (summary.worldNews || []).map(mapPublicNewsRow),
    worldNewsFallback: partialData,
    metrics: { ...inventory.metrics, events: summary.eventCount ?? null },
    partialData: Boolean(partialData || inventory.metrics.available === false || inventory.stale),
    complete: !partialData,
  };
}

async function loadHomeDataPayload() {
  const seeds = upcomingPublicEvents(await mergeSeedEventsAsync([])).map(event => ({
    id: String(event.id), name: event.name, city: event.city,
    date: event.start_date || event.startDate || event.date,
    end_date: event.end_date || event.endDate || event.start_date || event.startDate || event.date,
    event_status: event.event_status || "scheduled",
  }));
  const [result, inventory] = await Promise.all([
    supabase.rpc("qa_home_summary_v1", { seed_events: seeds }), getAtlasInventory(),
  ]);
  if (result.error || !result.data || typeof result.data !== "object") throw new Error("Home summary unavailable");
  return buildHomePayload(result.data, inventory);
}

const loadCachedHomeData = unstable_cache(loadHomeDataPayload, ["qa-home-summary-v2"], {
  revalidate: HOME_DATA_REVALIDATE_SECONDS, tags: ["qa-home-data", "qa-public-events"],
});
const loadPendingHomeData = createPendingLoad(loadCachedHomeData);
let lastSuccessfulHome = null;

export async function fetchHomeDataPayload() {
  try {
    const result = await loadPendingHomeData();
    lastSuccessfulHome = result;
    return result;
  } catch {
    if (lastSuccessfulHome) return { ...lastSuccessfulHome, partialData: true };
    return buildHomePayload({}, await getAtlasInventory(), true);
  }
}

function pickFields(row, fields) {
  return fields.reduce((result, field) => {
    if (row?.[field] !== undefined) result[field] = row[field];
    return result;
  }, {});
}

export async function fetchInitialHomeDataPayload() {
  return fetchHomeDataPayload();
}
