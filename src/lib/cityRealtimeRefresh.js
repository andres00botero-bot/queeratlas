function cityKey(value) {
  return String(value || "").trim().toLowerCase().replace(/[-\s]+/g, "_");
}

/** Ignore proven unrelated changes; refresh when replica data is incomplete. */
export function shouldRefreshCityPlaces(payload = {}, city, visibleIds) {
  if (!city) return true;
  if (!["INSERT", "UPDATE", "DELETE"].includes(payload.eventType)) return true;
  const next = payload.new || {}, previous = payload.old || {};
  const nextCity = cityKey(next.city), previousCity = cityKey(previous.city);
  const currentCity = cityKey(city);
  const id = String(next.id || previous.id || "");
  if (nextCity === currentCity || previousCity === currentCity || visibleIds?.has(id)) return true;
  if (payload.eventType === "DELETE") {
    if (previousCity) return false;
    // DELETE commonly contains just a primary key; the current venue set is
    // sufficient to tell whether this deletion affects the displayed list.
    return !id || !visibleIds;
  }
  if (payload.eventType === "INSERT") return !nextCity;
  // UPDATE can move a venue out of this city. A complete current ID set
  // protects that case even when replica identity omits the former city.
  return !nextCity || (!previousCity && !visibleIds);
}

export function shouldRefreshCityReviews(payload = {}, visibleIds) {
  if (!visibleIds) return true;
  const nextId = String(payload.new?.place_id || ""), previousId = String(payload.old?.place_id || "");
  if (visibleIds.has(nextId) || visibleIds.has(previousId)) return true;
  if (payload.eventType === "INSERT") return !nextId;
  // An UPDATE/DELETE with only the review primary key cannot prove which
  // venue lost a rating. Keep the existing refresh for these ambiguous cases.
  return !previousId;
}
