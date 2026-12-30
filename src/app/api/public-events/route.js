import { NextResponse } from "next/server";
import { fetchCachedEventRows } from "@/lib/server/publicEventCatalog";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await fetchCachedEventRows();
  if (result.error) return NextResponse.json({ error: "Events unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  // Data Cache handles sharing and invalidation. Do not retain a second CDN
  // snapshot that could outlive a publication or deletion invalidation.
  return NextResponse.json({ data: result.data }, { headers: { "Cache-Control": "no-store" } });
}
