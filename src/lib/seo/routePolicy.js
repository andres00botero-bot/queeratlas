// Public route identity. Database keys and entity IDs are never rewritten here.
import { canonicalCityPathname } from "../i18n/localeRouting.js";
import { isSupportedLocale } from "../i18n/locales.js";

const ALIASES = new Map([
  ["/events", "/events/calendar"],
  ["/now", "/now/news"],
  ["/now/happening-soon", "/events/happening-soon"],
  ["/compass", "/dictionary"],
]);

// These routes publish English editorial/legal content and declare English canonicals.
const ENGLISH_ONLY = new Set([
  "/dictionary", "/gay-guide", "/queer-guide", "/hbtq-guide", "/lgbtq-travel-guide",
  "/terms", "/privacy", "/community-policy", "/about", "/editorial-policy",
  "/verification", "/sources-and-reviews", "/corrections", "/contributors", "/contact",
]);

export function unlocalizedPath(path = "/") {
  const clean = String(path || "/").split(/[?#]/, 1)[0];
  const parts = clean.split("/").filter(Boolean);
  if (isSupportedLocale(parts[0])) parts.shift();
  return `/${parts.join("/")}`;
}

export function canonicalPublicPathname(pathname = "/") {
  if (/^\/(?:api|_next|monitoring)(?:\/|$)/.test(pathname) || /\.[^/]+$/.test(pathname)) return pathname;
  const parts = String(pathname).split("/").filter(Boolean);
  const locale = isSupportedLocale(parts[0]) ? parts.shift() : "";
  const path = `/${parts.join("/")}`;
  const canonical = canonicalCityPathname(ALIASES.get(path) || path);
  return locale && locale !== "en" ? `/${locale}${canonical === "/" ? "" : canonical}` : canonical;
}

export function routeSearchLocales(path, availableLocales) {
  const canonical = canonicalPublicPathname(unlocalizedPath(path));
  return ENGLISH_ONLY.has(canonical) ? availableLocales.filter((locale) => locale === "en") : availableLocales;
}

export function isNonPublicSearchRoute(pathname) {
  return /^\/(?:api|admin|dev|ambassador|favorites|messages|privacy-settings|contribute|nearby|search|community)(?:\/|$)/.test(unlocalizedPath(pathname));
}
