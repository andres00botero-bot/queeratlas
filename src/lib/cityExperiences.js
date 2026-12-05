/** Editorial pilot. No live prices, dates, ratings or customer identifiers are stored. */
const ATTRACTIONS_CJ_BASE = "https://www.kqzyfj.com/click-101928789-17362886";

export const CITY_EXPERIENCES = {
  madrid: [
    { id: "reina-sofia", category: "art", bookingUrl: "https://www.booking.com/attractions/es/prko9vezwv4j-reina-sofia-museum-admission.html", checkedAt: "2026-12-05", source: "Booking.com product page and attractions search", active: true },
    { id: "tapas-walk", category: "food", bookingUrl: "https://www.booking.com/attractions/es/prufz46r7zob-guided-walking-tour-with-tapas-tastings.html", checkedAt: "2026-12-05", source: "Booking.com product page; operator WONDER TOURS SL", active: true },
    { id: "royal-palace", category: "history", bookingUrl: "https://www.booking.com/attractions/es/pryxnnuzvdfc-madrid-royal-palace-guided-tour-with-skip-the-line-ticket.html", checkedAt: "2026-12-05", source: "Booking.com attractions search product PRyxNNuzVdFC", active: true },
  ],
};

export function getCityExperiences(city) {
  const key = String(city || "").toLowerCase();
  return (Object.hasOwn(CITY_EXPERIENCES, key) ? CITY_EXPERIENCES[key] : []).filter((item) => item.active);
}

export function getExperienceAffiliateLink(city, experienceId, locale = "en") {
  const experience = getCityExperiences(city).find((item) => item.id === experienceId);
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
