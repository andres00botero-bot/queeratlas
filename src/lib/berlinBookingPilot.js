export function isBerlinBookingPilot(place) {
  return String(place?.city || "").trim().toLowerCase() === "berlin"
    && String(place?.type || "").toLowerCase() === "hotel";
}

export function berlinPilotLink(href, { kind, id, placement, locale = "en" }) {
  if (!href) return "";
  const url = new URL(href);
  if (!["www.jdoqocy.com", "www.kqzyfj.com"].includes(url.hostname)) return href;
  const key = value => String(value).toLowerCase().replace(/[^a-z0-9_-]/g, "");
  url.searchParams.set("sid", `berlin_v1_${key(kind)}_${key(id)}_${key(placement)}_${key(locale)}`.slice(0, 100));
  return url.toString();
}
