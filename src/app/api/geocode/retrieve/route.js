import {
  isCoordinateInsideBounds,
} from "@/lib/cityGeocodingContext";
import { resolveServerCityGeocodingContext } from "@/lib/server/cityGeocodingContext";
import { authorizeGeocode, geocodeReply, geocodeSignal, reserveGeocodeQuota, validGeocodeInput } from "@/lib/server/geocodeGuard";

export const runtime = "nodejs";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  if (!validGeocodeInput(searchParams, "retrieve")) return geocodeReply({ error: "The selected address could not be verified." }, 400);
  const identity = await authorizeGeocode(request);
  if (identity.response) return identity.response;
  const limited = await reserveGeocodeQuota(identity.userId, 1);
  if (limited) return limited;
  const mapboxId = String(searchParams.get("id") || "").trim();
  const sessionToken = String(searchParams.get("sessionToken") || "").trim();
  const allowOutsideCity = searchParams.get("allowOutsideCity") === "true";
  const accessToken = process.env.MAPBOX_TOKEN || process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";
  let context;
  try { context = await resolveServerCityGeocodingContext(searchParams.get("city")); }
  catch { return geocodeReply({ error: "Address search is temporarily unavailable." }, 503); }

  if (!mapboxId || !sessionToken || !context.city || !context.bounds || !accessToken) {
    return geocodeReply({ error: "The selected address could not be verified." }, 400);
  }

  const params = new URLSearchParams({
    access_token: accessToken,
    language: "en",
    session_token: sessionToken,
  });

  try {
    const response = await fetch(
      `https://api.mapbox.com/search/searchbox/v1/retrieve/${encodeURIComponent(mapboxId)}?${params}`,
      { cache: "no-store", signal: geocodeSignal(request) },
    );
    if (!response.ok) {
      console.error("[api/geocode/retrieve] Mapbox request failed", { status: response.status });
      const error = response.status === 402
        ? "Address lookup is temporarily unavailable because the map service needs attention."
        : "The selected address could not be retrieved.";
      return geocodeReply({ error }, response.status === 402 ? 503 : 502);
    }

    const payload = await response.json();
    const feature = payload?.features?.[0];
    const lng = Number(feature?.geometry?.coordinates?.[0]);
    const lat = Number(feature?.geometry?.coordinates?.[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) {
      return geocodeReply({ error: "The selected address has no valid map position. Place the pin manually." }, 422);
    }
    if (!allowOutsideCity && !isCoordinateInsideBounds({ lat, lng }, context.bounds)) {
      return geocodeReply(
        { error: `The selected result is outside ${context.city}. Choose another result or place the pin manually.` },
        422,
      );
    }

    const properties = feature?.properties || {};
    return geocodeReply({
      address: properties.full_address || [properties.name, properties.place_formatted].filter(Boolean).join(", "),
      label: properties.name || properties.full_address || "Selected location",
      lat,
      lng,
      mapboxId,
      source: "mapbox-searchbox",
    });
  } catch (error) {
    console.error("[api/geocode/retrieve] failed", { code: error?.name });
    return geocodeReply({ error: "The selected address could not be retrieved. Place the pin manually." }, 502);
  }
}
