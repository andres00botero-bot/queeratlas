import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { supabase } from "@/lib/supabase";
import { fetchFollowedCityPreview, normalizeFollowedCityKeys, requireKnownFollowedCities } from "@/lib/followedCityEvents";
import { listCityRegistry } from "@/lib/server/cityRegistry";

const preview = unstable_cache((city, today) => fetchFollowedCityPreview(city, { client: supabase, today }), ["atlas-city-preview-v1"], { revalidate: 300, tags: ["qa-public-events"] });
const knownCities = unstable_cache(async () => (await listCityRegistry()).map((city) => String(city.key).replaceAll("_", "-")), ["atlas-followable-cities-v1"], { revalidate: 300, tags: ["qa-cities"] });
const response = (data, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

// Only public event previews are returned. The private followed-city list is
// submitted in a body, not embedded in URLs, analytics or a public cache key.
export async function POST(request) {
  let cities;
  try { cities = normalizeFollowedCityKeys((await request.json()).cities); }
  catch { return response({ error: "invalid_cities" }, 400); }
  if (!cities.length) return response({ eventsByCity: {}, failedCities: [] });
  let allowed;
  try { allowed = await knownCities(); } catch { return response({ error: "cities_unavailable" }, 503); }
  try { requireKnownFollowedCities(cities, allowed); }
  catch { return response({ error: "unknown_city" }, 400); }
  const today = new Date().toISOString().slice(0, 10);
  const eventsByCity = {};
  const failedCities = [];
  // Bounded parallelism avoids one connection burst per followed city.
  for (let offset = 0; offset < cities.length; offset += 4) {
    await Promise.all(cities.slice(offset, offset + 4).map(async (city) => {
      try { eventsByCity[city] = await preview(city, today); }
      catch { failedCities.push(city); }
    }));
  }
  return response({ eventsByCity, failedCities });
}
