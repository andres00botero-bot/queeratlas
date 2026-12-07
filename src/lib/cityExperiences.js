import { EXPANDED_CITY_EXPERIENCES, CITY_SIGHTSEEING_BUSES } from "./cityExperiencesExpansion.js";
import { MADRID_ADDITIONAL_EXPERIENCES } from "./cityExperiencesSpain.js";

/** Editorial selection. No live prices, dates, ratings or customer identifiers are displayed. */
const ATTRACTIONS_CJ_BASE = "https://www.kqzyfj.com/click-101928789-17362886";

export const CITY_EXPERIENCES = {
  ...EXPANDED_CITY_EXPERIENCES,
  madrid: [
    ...MADRID_ADDITIONAL_EXPERIENCES,
    { id: "reina-sofia", category: "art", bookingUrl: "https://www.booking.com/attractions/es/prko9vezwv4j-reina-sofia-museum-admission.html", checkedAt: "2026-12-05", source: "Booking.com product page and attractions search", active: true },
    { id: "tapas-walk", category: "food", bookingUrl: "https://www.booking.com/attractions/es/prufz46r7zob-guided-walking-tour-with-tapas-tastings.html", checkedAt: "2026-12-05", source: "Booking.com product page; operator WONDER TOURS SL", active: true },
    { id: "royal-palace", category: "history", bookingUrl: "https://www.booking.com/attractions/es/pryxnnuzvdfc-madrid-royal-palace-guided-tour-with-skip-the-line-ticket.html", checkedAt: "2026-12-05", source: "Booking.com attractions search product PRyxNNuzVdFC", active: true },
  ],
  new_york: [
    { id: "empire-state", category: "history", bookingUrl: "https://www.booking.com/attractions/us/prjyzis1wfkn-empire-state-building-admission.html", checkedAt: "2026-12-05", source: "Booking.com product PRJYziS1wfKN; listed New York bestseller #2 at review", active: true },
    { id: "liberty-cruise", category: "sightseeing", bookingUrl: "https://www.booking.com/attractions/us/prrbhbvtdbf5-new-york-city-90-minute-cruise-lady-liberty-bridges-and-skyline.html", checkedAt: "2026-12-05", source: "Booking.com attractions search PRrBHbvtdbF5; 2947 reviews at review; 90-minute Lady Liberty, Bridges and Skyline cruise", active: true },
    { id: "moma", category: "art", bookingUrl: "https://www.booking.com/attractions/us/profee3joybk-admission-to-the-museum-of-modern-art.html", checkedAt: "2026-12-05", source: "Booking.com product PROFee3JOyBK; listed New York bestseller #3 at review", active: true },
    { id: "911-museum", category: "history", bookingUrl: "https://www.booking.com/attractions/us/prgstbyhf5aj-911-memorial-museum-admission.html", checkedAt: "2026-12-05", source: "Booking.com product PRGstbYhf5aJ; listed New York bestseller #4 at review", active: true },
  ],
};

export function getCityExperiences(city) {
  const key = String(city || "").toLowerCase().replaceAll("-", "_");
  return (Object.hasOwn(CITY_EXPERIENCES, key) ? CITY_EXPERIENCES[key] : []).filter((item) => item.active);
}

export function getCityBusExperience(city) {
  const key = String(city || "").toLowerCase().replaceAll("-", "_");
  const item = Object.hasOwn(CITY_SIGHTSEEING_BUSES, key) ? CITY_SIGHTSEEING_BUSES[key] : null;
  return item?.active ? item : null;
}

export function getExperienceAffiliateLink(city, experienceId, locale = "en") {
  const bus = getCityBusExperience(city);
  const experience = getCityExperiences(city).find((item) => item.id === experienceId) || (bus?.id === experienceId ? bus : null);
  if (!experience) return "";
  const destination = new URL(experience.bookingUrl);
  if (destination.protocol !== "https:" || destination.hostname !== "www.booking.com" || !destination.pathname.startsWith("/attractions/")) return "";
  // Never reuse another integration's AID, dates or currency from a research result.
  destination.search = "";
  const language = ["en", "es", "fr", "de", "pt"].includes(locale) ? locale : "en";
  destination.searchParams.set("lang", language === "en" ? "en-gb" : language);
  const query = new URLSearchParams({ url: destination.toString(), sid: `experiences_${city}_${experience.id}` });
  return `${ATTRACTIONS_CJ_BASE}?${query}`;
}
