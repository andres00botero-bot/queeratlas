import "server-only";

import { unstable_cache } from "next/cache";
import { fetchPlacesForAtlasMetrics } from "@/lib/placesDataApi";
import { isPublishedEntity } from "@/lib/publicInventory";
import { normalizeCitySlug } from "@/lib/seo/entitySlug";
import { listCityRegistry } from "@/lib/server/cityRegistry";
import { supabase } from "@/lib/supabase";

export const ATLAS_METRICS_CACHE_TAG = "atlas-metrics";

async function loadServiceMetricsRows() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("services")
      .select("id,name,city").order("id", { ascending: true }).range(from, from + 999);
    if (error) return [];
    rows.push(...(data || []));
    if ((data || []).length < 1000) return rows;
  }
}

async function loadAtlasMetrics() {
  const [cities, placesResult, serviceRows] = await Promise.all([
    listCityRegistry(), fetchPlacesForAtlasMetrics(), loadServiceMetricsRows(),
  ]);
  const cityKeys = new Set(cities.map((city) => normalizeCitySlug(city?.key)).filter(Boolean));
  const places = (placesResult?.data || []).filter((place) =>
    isPublishedEntity(place) && cityKeys.has(normalizeCitySlug(place?.city)),
  );
  const services = serviceRows.filter((service) =>
    isPublishedEntity(service) && cityKeys.has(normalizeCitySlug(service?.city)),
  );
  const cityPlaceCounts = new Map();
  for (const entity of [...places, ...services]) {
    const key = normalizeCitySlug(entity.city);
    cityPlaceCounts.set(key, (cityPlaceCounts.get(key) || 0) + 1);
  }

  return {
    cities: cities.map((city) => ({ ...city, placeCount: cityPlaceCounts.get(normalizeCitySlug(city.key)) || 0 })),
    metrics: {
      countries: new Set(cities.map((city) => String(city?.country || "").trim()).filter(Boolean)).size,
      cities: cities.length,
      places: places.length + services.length,
      venues: places.length,
      services: services.length,
      generatedAt: new Date().toISOString(),
    },
  };
}

const getCachedAtlasMetrics = unstable_cache(
  loadAtlasMetrics,
  ["atlas-metrics-v5"],
  { revalidate: 300, tags: [ATLAS_METRICS_CACHE_TAG] },
);

export async function getAtlasInventory() {
  return getCachedAtlasMetrics();
}
