import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const apiSource = await readFile(new URL("../src/lib/placesDataApi.js", import.meta.url), "utf8");
const guardsSource = await readFile(new URL("../src/lib/supabaseErrorGuards.js", import.meta.url), "utf8");
let moduleId = 0;
async function freshApi() {
  const source = apiSource
    .replace('import { supabase } from "./supabase";', "const supabase = null;")
    .replace('import { shouldFallbackFromPlacesWithStats } from "./supabaseErrorGuards";', guardsSource);
  return import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}#${moduleId++}`);
}

function client(viewResponse, baseResponse = { data: [{ id: "base" }], error: null }) {
  const calls = [];
  return {
    calls,
    from(table) {
      return {
        select(fields) {
          const query = {
            eq() { return query; },
            async range(from, to) {
              calls.push({ table, fields, from, to });
              return table === "places_with_stats" ? viewResponse : baseResponse;
            },
          };
          return query;
        },
      };
    },
  };
}

const unavailable = { data: [], error: null, count: null, source: "unavailable" };
const success = client({ data: [{ id: "view", review_count: 2 }], error: null });
let api = await freshApi();
const result = await api.fetchPlacesQueryWithFallback({ client: success, fallbackToPlaces: false });
assert.equal(result.source, "places_with_stats");
assert.deepEqual(result.data, [{ id: "view", review_count: 2 }]);
assert.deepEqual(success.calls.map(call => call.table), ["places_with_stats"]);

for (const error of [
  { code: "42P01", message: "relation places_with_stats does not exist" },
  { code: "PGRST205", message: "Could not find places_with_stats in schema cache" },
  { code: "42703", message: "column places_with_stats.location does not exist" },
]) {
  api = await freshApi();
  const missing = client({ data: null, error });
  assert.deepEqual(await api.fetchPlacesQueryWithFallback({ client: missing, fallbackToPlaces: false }), unavailable);
  assert.deepEqual(await api.fetchPlacesQueryWithFallback({ client: missing, fallbackToPlaces: false }), unavailable);
  assert.deepEqual(missing.calls.map(call => call.table), ["places_with_stats"], "Neither first nor subsequent view-only lookup may query places");
  const fallback = await api.fetchPlacesQueryWithFallback({ client: missing });
  assert.equal(fallback.source, "places");
  assert.deepEqual(fallback.data, [{ id: "base" }]);
  assert.deepEqual(missing.calls.map(call => call.table), ["places_with_stats", "places"]);
}

api = await freshApi();
const error = { code: "42501", message: "permission denied" };
const denied = client({ data: [], error });
const failure = await api.fetchPlacesQueryWithFallback({ client: denied, fallbackToPlaces: false });
assert.equal(failure.error, error, "Genuine errors must propagate unchanged");
assert.equal(failure.source, "places_with_stats");
await api.fetchPlacesQueryWithFallback({ client: denied, fallbackToPlaces: false });
assert.deepEqual(denied.calls.map(call => call.table), ["places_with_stats", "places_with_stats"], "Genuine errors must not disable later view requests");

api = await freshApi();
const legacy = client({ error: { code: "42P01", message: "missing view" } });
const legacyResult = await api.fetchPlacesQueryWithFallback({ client: legacy });
assert.equal(legacyResult.source, "places");
assert.deepEqual(legacyResult.data, [{ id: "base" }]);
assert.deepEqual(legacy.calls.map(call => call.table), ["places_with_stats", "places"]);
// Run the actual hook fetch/merge body with minimal React state adapters. Effects
// stay idle so this checks result data without mounting browser subscriptions.
const hookSource = await readFile(new URL("../src/lib/usePlaces.js", import.meta.url), "utf8");
const fixture = { id: "venue-1", name: "Fixture Venue", city: "berlin", type: "bar", vibe: "mixed", vibe_tags: ["mixed", "chill"], venue_intel: { queue_wait: "Short queue" }, link: "https://example.test/venue", location: "Fixture address", hours: "18:00", legacy_vibe_user_set: true };
const hookApiSource = apiSource
  .replace('import { supabase } from "./supabase";', "const supabase = null;")
  .replace('import { shouldFallbackFromPlacesWithStats } from "./supabaseErrorGuards";', guardsSource);
const hookApiUrl = `data:text/javascript;base64,${Buffer.from(hookApiSource).toString("base64")}#hook`;
const hookPreamble = `
import { fetchPlacesQueryWithFallback as fetchView } from ${JSON.stringify(hookApiUrl)};
import { buildPlaceVibeDualWriteFields, inferVibeTagsFromLegacyVibe, isMissingVibeTagsColumnError, normalizeVibeTags } from ${JSON.stringify(new URL("../src/lib/vibeTaxonomy.js", import.meta.url).href)};
const state = []; let stateIndex = 0;
const useState = initial => { const index = stateIndex++; state[index] = initial; return [initial, next => { state[index] = next; }]; };
const useCallback = callback => callback;
const useEffect = () => {};
const logDevError = () => {};
const captureOperationalError = () => {};
export const calls = [];
const fixture = ${JSON.stringify(fixture)};
const supabase = { from(table) { calls.push(table); const query = {
  select() { return query; }, eq() { return query; },
  in: async () => ({ data: [{ place_id: fixture.id, rating: 4 }, { place_id: fixture.id, rating: 5 }], error: null }),
  range: async () => table === "places_with_stats"
    ? ({ data: null, error: { code: "42P01", message: "relation places_with_stats does not exist" } })
    : ({ data: [fixture], error: null })
}; return query; } };
export const getState = () => state;
const fetchPlacesQueryWithFallback = options => fetchView({ client: supabase, ...options });
`;
const hookModuleSource = hookPreamble + hookSource.replace(/import[\s\S]*?from "[^"]+";\r?\n/g, "");
const hookModule = await import(`data:text/javascript;base64,${Buffer.from(hookModuleSource).toString("base64")}`);
const hook = hookModule.usePlaces("berlin");
for (let run = 1; run <= 2; run++) {
  await hook.reloadPlaces();
  const [places, loading, loadError] = hookModule.getState();
  assert.equal(loading, false);
  assert.equal(loadError, "");
  assert.equal(places.length, 1);
  assert.deepEqual(places[0].venue_intel, fixture.venue_intel);
  assert.deepEqual(places[0].vibe_tags, fixture.vibe_tags);
  assert.equal(places[0].review_count, 2);
  assert.equal(places[0].avg_rating, 4.5);
  assert.equal(places[0].link, fixture.link);
  assert.equal(places[0].location, fixture.location);
}
assert.deepEqual(hookModule.calls, ["places", "reviews", "places_with_stats", "places", "reviews"], "Hook fallback must preserve venue data and live review stats without duplicate base reads");
console.log("Places view fallback: success, missing schema, repeated opt-out, genuine errors, default fallback and hook venue/review results passed.");
