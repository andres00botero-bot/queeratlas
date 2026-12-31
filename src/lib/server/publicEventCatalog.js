import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { gzip, gunzip } from "node:zlib";
import { promisify } from "node:util";

export const PUBLIC_EVENTS_CACHE_TAG = "qa-public-events";
// Match PostgREST's 1000-row limit. The complete snapshot is compressed below,
// so smaller DB pages do not help the cache limit; they only multiply reads.
const PAGE_SIZE = 1000;
let client;
const pending = new Map();
const compress = promisify(gzip);
const decompress = promisify(gunzip);

export function publicReadClient() {
  // Never reuse a signed-in browser client or forward request cookies/tokens
  // into a shared cache. These reads always run with the public RLS role.
  client ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      // Only the tagged catalogue cache owns freshness, not a second implicit
      // fetch cache that could survive publication/deletion invalidation.
      global: { fetch: (url, options) => fetch(url, { ...options, cache: "no-store" }) },
    },
  );
  return client;
}

const catalogue = unstable_cache(async (table) => {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await publicReadClient().from(table).select("*")
      .order("date", { ascending: true }).order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1).abortSignal(AbortSignal.timeout(12000));
    if (error || !Array.isArray(data)) throw new Error("Public event catalogue unavailable");
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  // Cache one complete snapshot, not independently expiring pages. Compress
  // inside the Data Cache to fit its 2MB entry limit without dropping intel.
  return (await compress(Buffer.from(JSON.stringify(rows)))).toString("base64");
}, ["qa-public-event-catalogue-v1"], { revalidate: 60, tags: [PUBLIC_EVENTS_CACHE_TAG] });

export async function fetchCachedEventRows(table = "events") {
  if (!["events", "global_events"].includes(table)) throw new Error("Invalid event catalogue");
  try {
    if (!pending.has(table)) {
      pending.set(table, catalogue(table).finally(() => pending.delete(table)));
    }
    const data = JSON.parse((await decompress(Buffer.from(await pending.get(table), "base64"))).toString("utf8"));
    return { data, error: null };
  } catch (error) {
    return { data: [], error };
  }
}
