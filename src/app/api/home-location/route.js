import { cityCoreConfig } from "@/lib/cityCore";
import { resolveRequestCity } from "@/lib/homePersonalization";

export const dynamic = "force-dynamic";

export function GET(request) {
  // Only return an Atlas city. Never persist or expose IPs or coordinates.
  return Response.json({ city: resolveRequestCity(request.headers, cityCoreConfig) }, {
    headers: { "Cache-Control": "private, no-store, max-age=0", "Vercel-CDN-Cache-Control": "no-store" },
  });
}
