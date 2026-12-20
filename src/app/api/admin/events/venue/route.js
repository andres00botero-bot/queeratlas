import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { getAuthenticatedRequestContext } from "@/lib/telemetry/serverSupabase";
import { buildEventPath, buildVenuePath } from "@/lib/seo/entitySlug";
import { cityPath } from "@/lib/cityRouting";
import { toLocalePath } from "@/lib/i18n/localeRouting";

const fields = "id,name,city,location,ambassador_venue_id,venue_link_disabled";
const validId = value => /^(?:[1-9]\d{0,18})$/.test(String(value ?? "")) && BigInt(value) <= 9223372036854775807n;
const reply = (data, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

async function adminContext(request) {
  const context = await getAuthenticatedRequestContext(request);
  if (!context) return null;
  const { data, error } = await context.client.rpc("qa_is_admin");
  return !error && data === true ? context : null;
}

export async function GET(request) {
  try {
    const context = await adminContext(request);
    if (!context) return reply({ error: "unauthorized" }, 401);
    const id = new URL(request.url).searchParams.get("eventId");
    if (!validId(id)) return reply({ error: "invalid-event" }, 400);
    const { data: event, error } = await context.client.from("events").select(fields).eq("id", id).maybeSingle();
    if (error) return reply({ error: "load-failed" }, 503);
    if (!event) return reply({ error: "event-not-found" }, 404);
    const venues = [];
    for (let from = 0; ; from += 1000) {
      const result = await context.client.from("places").select("id,name,city,location")
        .eq("city", event.city).order("name").order("id").range(from, from + 999);
      if (result.error) return reply({ error: "load-failed" }, 503);
      venues.push(...result.data);
      if (result.data.length < 1000) break;
    }
    return reply({ event, venues });
  } catch { return reply({ error: "load-failed" }, 503); }
}

export async function POST(request) {
  try {
    const context = await adminContext(request);
    if (!context) return reply({ error: "unauthorized" }, 401);
    let body;
    try { body = await request.json(); } catch { return reply({ error: "invalid-request" }, 400); }
    if (!validId(body?.eventId) || !(body?.venueId === null || validId(body?.venueId))) {
      return reply({ error: "invalid-request" }, 400);
    }
    const { data: before, error: loadError } = await context.client.from("events").select(fields).eq("id", body.eventId).maybeSingle();
    if (loadError) return reply({ error: "load-failed" }, 503);
    if (!before) return reply({ error: "event-not-found" }, 404);
    // The existing RPC enforces admin access and same-city linking atomically.
    const { error } = await context.client.rpc("qa_admin_link_ambassador_event", {
      p_event_id: body.eventId, p_venue_id: body.venueId,
    });
    if (error) return reply({ error: error.code === "42501" ? "unauthorized" : "save-failed" }, error.code === "42501" ? 403 : 409);
    const event = { ...before, ambassador_venue_id: body.venueId, venue_link_disabled: body.venueId === null };
    try {
      const ids = [...new Set([before.ambassador_venue_id, body.venueId].filter(value => value != null))];
      const { data: venues } = ids.length ? await context.client.from("places").select("id,name,city").in("id", ids) : { data: [] };
      const paths = [cityPath(event.city), buildEventPath(event.city, event), ...(venues || []).map(venue => buildVenuePath(venue.city, venue))];
      revalidateTag("qa-public-events", { expire: 0 });
      for (const path of paths) {
        revalidatePath(path);
        for (const locale of ["es", "fr", "de", "pt"]) revalidatePath(toLocalePath(path, locale));
      }
    } catch (error) { console.warn("Event venue link saved; cache refresh failed", error?.name); }
    return reply({ event });
  } catch { return reply({ error: "save-failed" }, 503); }
}
