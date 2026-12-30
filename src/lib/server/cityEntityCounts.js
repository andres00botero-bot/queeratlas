import "server-only";
import { unstable_cache } from "next/cache";
import { fetchCachedEventRows, publicReadClient } from "./publicEventCatalog";
import { mergeSeedEventsAsync } from "@/lib/seedMerge";
import { normalizeCityKey } from "@/features/city/checkinFeature";
import { isUpcomingPublishedEvent, uniquePublishedEntities } from "@/lib/publicInventory";

const placeCounts = unstable_cache(async () => {
  const { data, error } = await publicReadClient().rpc("qa_city_place_counts_v1").abortSignal(AbortSignal.timeout(12000));
  if (error || !Array.isArray(data)) throw new Error("City counts unavailable");
  return data;
}, ["qa-city-place-counts-v1"], { revalidate: 300, tags: ["qa-city-entity-counts", "atlas-metrics"] });

export async function getCityEntityCounts(city) {
  const key = normalizeCityKey(city);
  const [inventory, events] = await Promise.all([
    placeCounts().catch(() => null), fetchCachedEventRows(),
  ]);
  let venues = inventory ? 0 : null, services = inventory ? 0 : null;
  for (const row of inventory || []) {
    if (normalizeCityKey(row.city) !== key) continue;
    venues += Number(row.venues);
    services += Number(row.services);
  }
  // Merge seeds before filtering so DB overrides still suppress old seeds.
  // Date filtering stays outside the shared source cache, including midnight.
  const merged = await mergeSeedEventsAsync([...events.data].sort((a, b) => Number(a.id) - Number(b.id)));
  const count = events.error ? null : uniquePublishedEntities(merged)
    .filter((event) => normalizeCityKey(event.city) === key && isUpcomingPublishedEvent(event)).length;
  return { venues, events: count, services };
}
