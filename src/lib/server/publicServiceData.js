import "server-only";
import { unstable_cache } from "next/cache";
import { gzip, gunzip } from "node:zlib";
import { promisify } from "node:util";
import { publicReadClient } from "./publicEventCatalog";
import { fetchServicesForCity, normalizeServiceRows } from "@/lib/servicesDataApi";

const compress = promisify(gzip), decompress = promisify(gunzip);
const pending = new Map();
const services = unstable_cache(async (city) => {
  const result = await fetchServicesForCity({ city, client: publicReadClient(), select: "*", normalize: false });
  if (result.error) {
    const error = new Error("Public services unavailable");
    error.partialResult = result;
    throw error;
  }
  return (await compress(Buffer.from(JSON.stringify(result)))).toString("base64");
}, ["qa-public-service-city-v1"], { revalidate: 60, tags: ["qa-public-services", "atlas-metrics"] });

export async function fetchPublicServices({ city, raw = false } = {}) {
  const key = String(city || "").trim();
  if (!key) throw new Error("Public service reads must be city scoped");
  const format = (result) => raw ? result : { ...result, data: normalizeServiceRows(result.data) };
  try {
    if (!pending.has(key)) pending.set(key, services(key).finally(() => pending.delete(key)));
    const result = JSON.parse((await decompress(Buffer.from(await pending.get(key), "base64"))).toString("utf8"));
    return format(result);
  } catch (error) {
    return format(error.partialResult || { data: [], error });
  }
}
