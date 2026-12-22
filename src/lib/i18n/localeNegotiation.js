import { DEFAULT_LOCALE, getPublishedLocales, normalizeLocale } from "./locales.js";
import { defaultsToFrenchByCountry, defaultsToGermanByCountry, defaultsToPortugueseByCountry, defaultsToSpanishByCountry } from "./localeGeo.js";

const published = getPublishedLocales().map(item => item.code);

function preferences(header) {
  return String(header || "").slice(0, 8192).split(",").slice(0, 100).flatMap((entry, order) => {
    const [range, ...parameters] = entry.trim().toLowerCase().split(";").map(part => part.trim());
    if (range !== "*" && !/^[a-z]{1,8}(?:-[a-z0-9]{1,8})*$/.test(range)) return [];
    const weights = parameters.filter(part => /^q\s*=/.test(part));
    const weight = weights[0]?.split("=").slice(1).join("=").trim();
    if (weights.length > 1 || (weight !== undefined && !/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(weight))) return [];
    return [{ locale: range === "*" ? "*" : normalizeLocale(range, ""), quality: weight === undefined ? 1 : Number(weight), order }];
  });
}

function countryLocale(country) {
  if (defaultsToGermanByCountry(country)) return "de";
  if (defaultsToFrenchByCountry(country)) return "fr";
  if (defaultsToPortugueseByCountry(country)) return "pt";
  if (defaultsToSpanishByCountry(country)) return "es";
  return DEFAULT_LOCALE;
}

/** Includes English; honours q weights, q=0 exclusions, regional tags and wildcards. */
export function resolveAutomaticLocale({ acceptLanguage = "", countryCode = "" } = {}) {
  const requested = preferences(acceptLanguage);
  const geoLocale = countryLocale(countryCode);
  const ranked = published.map(locale => {
    const explicit = requested.filter(item => item.locale === locale);
    const matches = explicit.length ? explicit : requested.filter(item => item.locale === "*");
    const best = matches.sort((a, b) => b.quality - a.quality || a.order - b.order)[0];
    return { locale, quality: best?.quality, order: best?.order, explicit: Boolean(explicit.length) };
  });
  const candidates = ranked.filter(item => item.quality > 0).sort((a, b) =>
    b.quality - a.quality || Number(b.explicit) - Number(a.explicit) || a.order - b.order ||
    Number(b.locale === geoLocale) - Number(a.locale === geoLocale) ||
    Number(b.locale === DEFAULT_LOCALE) - Number(a.locale === DEFAULT_LOCALE)
  );
  if (candidates.length) return candidates[0].locale;
  // Country inference must not resurrect a language explicitly excluded by q=0.
  if (ranked.some(item => item.locale === geoLocale && item.quality !== 0)) return geoLocale;
  // Keep the site usable if none of its published languages is acceptable.
  return DEFAULT_LOCALE;
}
