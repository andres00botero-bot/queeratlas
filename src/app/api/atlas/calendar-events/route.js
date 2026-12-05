import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { supabase } from "@/lib/supabase";
import { listCityRegistry } from "@/lib/server/cityRegistry";
import { calendarDiscoveryInput, discoverCalendarEvents } from "@/lib/calendarDiscovery";

const registry = unstable_cache(async () => (await listCityRegistry()).map((city) => String(city.key).replaceAll("_", "-")), ["atlas-calendar-cities-v1"], { revalidate: 300, tags: ["qa-cities"] });
const discover = unstable_cache((city, date) => discoverCalendarEvents(city, date, { client: supabase }), ["atlas-calendar-day-v1"], { revalidate: 300, tags: ["qa-public-events"] });
const reply = (payload, status = 200) => NextResponse.json(payload, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request) {
  let input;
  try { input = calendarDiscoveryInput(await request.json()); } catch { return reply({ error: "invalid_search" }, 400); }
  try {
    if (!(await registry()).includes(input.city)) return reply({ error: "unknown_city" }, 400);
    const events = await discover(input.city, input.date);
    return reply({ events: input.search ? events.filter((event) => event.name.toLocaleLowerCase().includes(input.search.toLocaleLowerCase())) : events });
  } catch { return reply({ error: "events_unavailable" }, 503); }
}
