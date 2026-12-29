import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { isPubliclyVisible } from "../src/lib/publicationVisibility.js";
import { upcomingPublicEvents } from "../src/features/events/eventScope.js";
import { discoverCalendarEvents } from "../src/lib/calendarDiscovery.js";
import { normalizeHomeCity } from "../src/lib/homePersonalization.js";

for (const status of ["draft", "hold", "rejected", "blocked", "not_published"]) {
  assert.equal(isPubliclyVisible({ seo_quality_status: ` ${status.toUpperCase()} ` }), false);
  assert.equal(isPubliclyVisible({ seo_quality_status: "published", status }), false);
}
assert.equal(isPubliclyVisible({ seo_indexable: false }), true, "Noindex alone must not hide a published listing");
assert.equal(isPubliclyVisible(null), false);

const event = { id: "public", name: "Future event", city: "copenhagen", date: "2099-01-15", end_date: "2099-01-15", hours: "21:00", event_status: "scheduled" };
const events = [event, { ...event, id: "noindex", seo_indexable: false }, { ...event, id: "held", seo_quality_status: "hold" }];
assert.deepEqual(upcomingPublicEvents(events, "2099-01-01").map(row => row.id), ["public", "noindex"]);

let calendarProjection;
const query = {
  select(fields) { calendarProjection = fields; return this; },
  in() { return this; }, lt() { return this; }, or() { return this; }, order() { return this; },
  limit: async () => ({ data: events, error: null }),
};
const calendar = await discoverCalendarEvents("copenhagen", "2099-01-15", {
  client: { from: () => query }, mergeEvents: rows => rows,
});
assert.ok(calendarProjection.includes("seo_quality_status"));
assert.deepEqual(calendar.map(row => row.id), ["public", "noindex"]);

const venues = [
  { id: 1, name: "Public venue", city: "copenhagen", type: "bar", description: "Public information", review_count: 1 },
  { id: 2, name: "Public noindex venue", city: "copenhagen", seo_indexable: false },
  { id: 3, name: "Held venue", city: "copenhagen", seo_quality_status: "hold", review_count: 100 },
  { id: 4, name: "Rejected venue", city: "copenhagen", seo_quality_status: "rejected" },
];
const globalRows = [
  { ...event, id: "world", name: "Global public" },
  { ...event, id: "world-held", seo_quality_status: "hold" },
];
const calls = [];
let failSummary = false;
const context = vm.createContext({
  supabase: { rpc: async name => {
    calls.push(name);
    if (failSummary) return { error: { code: "57014" } };
    return { data: { localUpdates: { copenhagen: {events,venue:venues[0],venueCount:2,eventCount:2} },
      featuredCandidates: venues,worldNews: [],citySignals: [],eventCount:3 },error:null };
  } },
  mergeSeedEventsAsync: async rows => rows,
  fetchPlacesForAtlas: async () => ({ data: venues }),
  getPublishedNews: async () => ({ items: [], available: true }),
  getAtlasInventory: async () => ({ metrics: { countries: 1, cities: 1, places: 2 } }),
  normalizeVenueIntel: () => Object.fromEntries([
    ...["queueWait", "bestNights", "crowdMix"].map(key => [key, "Verified topic with sufficient detail"]),
    ["sourceUrls", []],
  ]),
  buildEventIntelFallback: () => ({}), getIntentEvidenceBits: () => 0,
  createPendingLoad: fn => fn, unstable_cache: fn => fn,
  isPubliclyVisible, upcomingPublicEvents, normalizeHomeCity, mapPublicNewsRow: row => row,
  cityCoreConfig: { copenhagen: { country: "Denmark" } },
});
const home = await readFile(new URL("../src/lib/homeDataApi.js", import.meta.url), "utf8");
vm.runInContext(home.replace(/^import[\s\S]*?;\r?\n/gm, "").replace(/^export /gm, "") +
  "\nglobalThis.auditHome = { loadHomeDataPayload, fetchInitialHomeDataPayload };", context);
const payload = await context.auditHome.loadHomeDataPayload();
assert.equal(payload.places.length, 0, "The homepage must not receive the venue catalogue");
assert.equal(payload.events.length, 0, "City summaries replace the full event catalogue");
assert.deepEqual(Array.from(payload.localUpdates.copenhagen.events, row => row.id), ["public", "noindex"]);
assert.equal(payload.featuredVenue.id, 1, "Held venue must not win featured scoring");
const initial = await context.auditHome.fetchInitialHomeDataPayload();
assert.equal(initial.localUpdates.copenhagen.venue.id, 1);
assert.equal(initial.metrics.events, 3);
assert.ok(calls.every(name => name === "qa_home_summary_v1"));
failSummary = true;
const stale = await context.auditHome.fetchInitialHomeDataPayload();
assert.equal(stale.metrics.events, 3, "A timeout retains a known successful event total");
assert.equal(stale.localUpdates.copenhagen.events.length, 2);
assert.equal(stale.partialData, true);
const cold = vm.createContext({ ...context });
vm.runInContext(home.replace(/^import[\s\S]*?;\r?\n/gm, "").replace(/^export /gm, ""), cold);
const unavailable = await cold.fetchInitialHomeDataPayload();
assert.equal(unavailable.complete, false, "Empty timeout fallback must not be presented as complete initial data");
assert.equal(unavailable.metrics.events, null);
assert.equal(unavailable.partialData, true);
console.log("Publication boundaries passed: actual home loaders/projections, featured/local picks, global/local events, calendar and published noindex visibility.");
