import { VENUE_EDITORIAL_TRANSLATIONS } from "./venueEditorialTranslations.data.js";

const clean = (value) => String(value || "").trim().replace(/\s+/g, " ");
const FIELDS = [
  ["queue_wait", "queueWait"], ["best_nights", "bestNights"],
  ["crowd_mix", "crowdMix"], ["dress_code", "dressCode"],
  ["staff_inclusivity", "staffInclusivity"],
];

/** Use a reviewed translation only while its individual English source is unchanged. */
export function localizeVenueEditorial(place, locale = "en") {
  if (!place || locale === "en") return place;
  const entry = VENUE_EDITORIAL_TRANSLATIONS[String(place.id)];
  const translated = entry?.locales[locale];
  if (!translated || String(place.city || "").replaceAll("_", "-") !== entry.city) return place;
  const result = { ...place };
  if (translated.description && clean(place.description) === clean(entry.source.description)) {
    result.description = translated.description;
    result.descriptionLocale = locale;
  }
  const sourceIntel = place.venue_intel || place;
  const intel = { ...sourceIntel };
  for (const [snake, camel] of FIELDS) {
    const source = clean(sourceIntel[snake] ?? sourceIntel[camel]).slice(0, 320);
    if (translated[snake] && source === clean(entry.source[snake]).slice(0, 320)) {
      intel[snake] = translated[snake];
    }
  }
  result.venue_intel = intel;
  return result;
}
