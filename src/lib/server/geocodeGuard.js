import "server-only";
import { getAuthenticatedRequestContext, getTelemetryServiceClient } from "@/lib/telemetry/serverSupabase";

export function geocodeReply(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
}

export function validGeocodeInput(params, mode) {
  const city = String(params.get("city") || "").trim();
  const session = String(params.get("sessionToken") || "");
  const value = String(params.get(mode === "suggest" ? "q" : "id") || "").trim();
  return city.length > 0 && city.length <= 100 && !/[\x00-\x1f]/.test(city) &&
    /^[a-zA-Z0-9][a-zA-Z0-9_-]{7,127}$/.test(session) &&
    (mode === "suggest" ? value.length >= 3 && value.length <= 200 && !/[\x00-\x1f]/.test(value)
      : /^[a-zA-Z0-9_:.+/=-]{1,512}$/.test(value)) &&
    [null, "true", "false"].includes(params.get("allowOutsideCity"));
}

export async function authorizeGeocode(request) {
  const origin = request.headers.get("origin");
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get("sec-fetch-site") === "cross-site") {
    return { response: geocodeReply({ error: "Address search is unavailable from this page." }, 403) };
  }
  let timer;
  try {
    const identity = await Promise.race([
      getAuthenticatedRequestContext(request),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("identity_timeout")), 5000); }),
    ]);
    if (!identity) return { response: geocodeReply({ error: "Please sign in again to search for an address." }, 401) };
    return { userId: identity.user.id };
  } catch {
    return { response: geocodeReply({ error: "Address search is temporarily unavailable. You can place the pin manually." }, 503) };
  } finally { clearTimeout(timer); }
}

export async function reserveGeocodeQuota(userId, units) {
  try {
    const { data, error } = await getTelemetryServiceClient().rpc("qa_consume_geocode_quota", { p_user_id: userId, p_units: units })
      .abortSignal(AbortSignal.timeout(3000));
    const result = Array.isArray(data) ? data[0] : null;
    if (error || !result || typeof result.allowed !== "boolean") throw new Error("quota_unavailable");
    if (!result.allowed) return geocodeReply({ error: "Address search limit reached. Try again later, or place the pin manually." }, 429,
      { "Retry-After": String(Math.max(1, Number(result.retry_after) || 60)) });
    return null;
  } catch {
    // Fail closed: a broken quota service must never turn into unlimited billing.
    return geocodeReply({ error: "Address search is temporarily unavailable. You can place the pin manually." }, 503);
  }
}

export function geocodeSignal(request) {
  return AbortSignal.any([request.signal, AbortSignal.timeout(6000)]);
}
