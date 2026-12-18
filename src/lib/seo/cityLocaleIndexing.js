import { hasLocalizedCityGuide } from "../cityGuideTranslations.js";
import { getSearchReadyLocales } from "../i18n/localeSeoRollout.js";

// The same eligible languages drive robots, HTML alternates and XML sitemaps.
export function citySearchLocales(city, { discovery = false, hotels = false } = {}) {
  return getSearchReadyLocales().filter((locale) => {
    if (hotels) return true;
    if (locale === "fr" || (!discovery && locale === "pt")) return hasLocalizedCityGuide(city, locale);
    return true;
  });
}
