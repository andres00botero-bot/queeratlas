import "server-only";
import { unstable_cache } from "next/cache";
import { gzip, gunzip } from "node:zlib";
import { promisify } from "node:util";
import { publicReadClient } from "./publicEventCatalog";
import { fetchPlacesForAtlas } from "@/lib/placesDataApi";

const compress = promisify(gzip), decompress = promisify(gunzip);
const pending = new Map();
const places = unstable_cache(async (city, id) => {
  const result = await fetchPlacesForAtlas({ client: publicReadClient(), filters: { city, id } });
  if (result.error || result.statsError) {
    const error = new Error("Public venue data unavailable");
    error.partialResult = result;
    throw error;
  }
  return (await compress(Buffer.from(JSON.stringify(result)))).toString("base64");
}, ["qa-public-place-data-v1"], { revalidate: 60, tags: ["qa-public-places", "atlas-metrics"] });

export async function fetchPublicPlaces({ filters = {} } = {}) {
  const city = String(filters.city || "").trim(), id = String(filters.id || "").trim();
  if (!city && !id) throw new Error("Public venue reads must be scoped");
  const key = JSON.stringify([city, id]);
  try {
    if (!pending.has(key)) pending.set(key, places(city, id).finally(() => pending.delete(key)));
    return JSON.parse((await decompress(Buffer.from(await pending.get(key), "base64"))).toString("utf8"));
  } catch (error) {
    return error.partialResult || { data: [], error, statsError: error };
  }
}
