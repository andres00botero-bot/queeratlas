import "server-only";

import { unstable_cache } from "next/cache";
import { normalizeCitySlug } from "@/lib/seo/entitySlug";
import { listCityRegistry } from "@/lib/server/cityRegistry";
import { supabase } from "@/lib/supabase";

export const ATLAS_METRICS_CACHE_TAG = "atlas-metrics";
let lastSuccessfulInventory = null;

async function loadAtlasMetrics() {
  const [cities, result] = await Promise.all([
    listCityRegistry(), supabase.rpc("qa_atlas_inventory_counts_v1"),
  ]);
  if (result?.error || !Array.isArray(result?.data)) {
    throw new Error("Complete inventory statistics unavailable");
  }
  const cityKeys = new Set(cities.map((city) => normalizeCitySlug(city?.key)).filter(Boolean));
  const cityPlaceCounts = new Map();
  let venues = 0, services = 0;
  for (const row of result.data) {
    const key = normalizeCitySlug(row.city);
    if (!cityKeys.has(key)) continue;
    const venueCount = Number(row.venues), serviceCount = Number(row.services);
    if (row.venues == null || row.services == null || ![venueCount, serviceCount].every(value => Number.isSafeInteger(value) && value >= 0)) {
      throw new Error("Invalid inventory statistics");
    }
    venues += venueCount; services += serviceCount;
    cityPlaceCounts.set(key, (cityPlaceCounts.get(key) || 0) + venueCount + serviceCount);
  }

  return {
    cities: cities.map((city) => ({ ...city, placeCount: cityPlaceCounts.get(normalizeCitySlug(city.key)) || 0 })),
    metrics: {
      available: true,
      countries: new Set(cities.map((city) => String(city?.country || "").trim()).filter(Boolean)).size,
      cities: cities.length,
      places: venues + services,
      venues,
      services,
      generatedAt: new Date().toISOString(),
    },
  };
}

const getCachedAtlasMetrics = unstable_cache(
  loadAtlasMetrics,
  ["atlas-metrics-v7"],
  { revalidate: 300, tags: [ATLAS_METRICS_CACHE_TAG] },
);

export async function getAtlasInventory() {
  try {
    const inventory = await getCachedAtlasMetrics();
    lastSuccessfulInventory = inventory;
    return inventory;
  } catch {
    // Failed loads throw inside unstable_cache, so they cannot replace a good
    // shared cached value. Keep a process-local successful snapshot as well.
    if (lastSuccessfulInventory) return { ...lastSuccessfulInventory, stale: true };
    const cities = await listCityRegistry().catch(() => []);
    return {
      cities: cities.map((city) => ({ ...city, placeCount: null })),
      metrics: {
        available: false,
        countries: cities.length ? new Set(cities.map((city) => city.country).filter(Boolean)).size : null,
        cities: cities.length || null,
        places: null, venues: null, services: null, generatedAt: null,
      },
    };
  }
}
