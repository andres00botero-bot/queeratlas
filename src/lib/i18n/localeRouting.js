import { DEFAULT_LOCALE, isSupportedLocale, normalizeLocale } from "./locales.js";

export function getLocaleFromPathname(pathname) {
  const segment = String(pathname || "").split("/").filter(Boolean)[0] || "";
  return isSupportedLocale(segment) ? normalizeLocale(segment) : null;
}

/** Normalize only the public city segment, never entity IDs or query values. */
export function canonicalCityPathname(pathname = "/") {
  if (/^\/(?:api|_next|monitoring)(?:\/|$)/.test(pathname) || /\.[^/]+$/.test(pathname)) return pathname;
  const segments = String(pathname).split("/");
  const cityIndex = isSupportedLocale(segments[1]) ? 2 : 1;
  const city = segments[cityIndex] || "";
  if (!/^[a-z0-9]+(?:_[a-z0-9]+)+$/i.test(city)) return pathname;
  segments[cityIndex] = city.replaceAll("_", "-");
  return segments.join("/");
}

export function toLocalePath(pathname, locale) {
  const targetLocale = normalizeLocale(locale);
  const value = String(pathname || "/");
  const [pathWithQuery, hash = ""] = value.split("#", 2);
  const [path = "/", query = ""] = pathWithQuery.split("?", 2);
  const segments = path.split("/").filter(Boolean);

  if (isSupportedLocale(segments[0])) segments.shift();

  const localizedPath = `/${targetLocale}${segments.length ? `/${segments.join("/")}` : ""}`;
  return `${localizedPath}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
}

export function resolveRequestedLocale({ urlLocale, accountLocale, cookieLocale } = {}) {
  return normalizeLocale(urlLocale || accountLocale || cookieLocale || DEFAULT_LOCALE);
}
