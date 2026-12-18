import { NextResponse } from "next/server";
import { DEFAULT_LOCALE, getPublishedLocales, isSupportedLocale, normalizeLocale } from "@/lib/i18n/locales";
import { defaultsToFrenchByCountry, defaultsToGermanByCountry, defaultsToPortugueseByCountry, defaultsToSpanishByCountry } from "@/lib/i18n/localeGeo";
import { isLocaleSearchReady } from "@/lib/i18n/localeSeoRollout";
import { canonicalPublicPathname, isNonPublicSearchRoute } from "@/lib/seo/routePolicy";

const LOCALE_COOKIE = "qa_locale";
const LOCALE_PREFERENCE_COOKIE = "qa_locale_preference";
const PUBLISHED_LOCALE_CODES = new Set(getPublishedLocales().map((locale) => locale.code));

function isPublishedLocale(locale) {
  return PUBLISHED_LOCALE_CODES.has(normalizeLocale(locale));
}

function withLocaleHeader(request, locale, pathname = "/") {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-qa-locale", locale);
  requestHeaders.set("x-qa-pathname", pathname || "/");
  return requestHeaders;
}

function rememberLocale(response, locale) {
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  if (!isLocaleSearchReady(locale)) {
    response.headers.set("X-Robots-Tag", "noindex, follow");
  }
  return response;
}

function protectNonPublicSearch(response, pathname) {
  if (isNonPublicSearchRoute(pathname)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

function isDocumentNavigation(request) {
  const destination = request.headers.get("sec-fetch-dest");
  const acceptsHtml = request.headers.get("accept")?.includes("text/html");
  return destination === "document" || (!destination && acceptsHtml);
}

function isSearchCrawler(request) {
  return /(?:bot|crawler|spider|slurp|bingpreview)/i.test(request.headers.get("user-agent") || "");
}

function preferredPublishedLocale(acceptLanguage = "") {
  const requested = String(acceptLanguage)
    .split(",")
    .map((entry) => entry.trim().split(";", 1)[0])
    .map((entry) => normalizeLocale(entry, ""));
  return requested.find((locale) => isPublishedLocale(locale) && locale !== DEFAULT_LOCALE) || null;
}

function geoLocaleRedirect(request, pathname, locale) {
  const localizedUrl = request.nextUrl.clone();
  localizedUrl.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  const response = NextResponse.redirect(localizedUrl);
  // Do not let a location-dependent first-visit redirect be shared by caches.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export function proxy(request) {
  const { pathname } = request.nextUrl;
  // Locale routing applies to pages only, never API calls or static resources.
  if (/^\/(?:api|_next|monitoring)(?:\/|$)/.test(pathname) || /\.[^/]+$/.test(pathname)) {
    return protectNonPublicSearch(NextResponse.next(), pathname);
  }
  const segments = pathname.split("/").filter(Boolean);
  const urlLocale = isSupportedLocale(segments[0]) ? normalizeLocale(segments[0]) : null;

  // Public city URLs use hyphens; database city keys may still use underscores.
  // Redirect before locale rewriting so every nested city route keeps its language,
  // entity slug and query string. Never rewrite identifiers deeper in the URL.
  const canonicalPathname = canonicalPublicPathname(pathname);
  if (canonicalPathname !== pathname) {
    const canonicalUrl = request.nextUrl.clone();
    canonicalUrl.pathname = canonicalPathname;
    const response = NextResponse.redirect(canonicalUrl, 308);
    // /en is an explicit English choice. Prevent an existing language cookie or
    // browser-language redirect from sending this request back to another locale.
    if (urlLocale === DEFAULT_LOCALE) {
      rememberLocale(response, DEFAULT_LOCALE);
      response.cookies.set(LOCALE_PREFERENCE_COOKIE, "manual", { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
      response.headers.set("Cache-Control", "private, no-store");
    }
    return response;
  }

  if (urlLocale && isPublishedLocale(urlLocale)) {
    const internalUrl = request.nextUrl.clone();
    internalUrl.pathname = `/${segments.slice(1).join("/")}` || "/";
    return protectNonPublicSearch(rememberLocale(
      NextResponse.rewrite(internalUrl, {
        request: { headers: withLocaleHeader(request, urlLocale, internalUrl.pathname) },
      }),
      urlLocale
    ), pathname);
  }

  const cookieLocaleValue = request.cookies.get(LOCALE_COOKIE)?.value;
  // A localized rewrite can re-enter the proxy at the unprefixed path.
  const rewrittenLocale = request.headers.get("x-qa-locale");
  if (rewrittenLocale && isSupportedLocale(rewrittenLocale) && isPublishedLocale(rewrittenLocale) &&
      request.headers.get("x-qa-pathname") === pathname) {
    return protectNonPublicSearch(NextResponse.next({
      request: { headers: withLocaleHeader(request, normalizeLocale(rewrittenLocale), pathname) },
    }), pathname);
  }
  const cookieLocale = normalizeLocale(cookieLocaleValue);
  const hasSavedLocale = Boolean(cookieLocaleValue && isSupportedLocale(cookieLocaleValue) && isPublishedLocale(cookieLocale));
  const hasManualLocalePreference = request.cookies.get(LOCALE_PREFERENCE_COOKIE)?.value === "manual";

  // An explicit visitor choice always wins. Older English locale cookies did not
  // record their source, so they must not prevent country-based first-visit
  // localization for language-targeted markets.
  if (hasSavedLocale && hasManualLocalePreference && cookieLocale !== DEFAULT_LOCALE) {
    const localizedUrl = request.nextUrl.clone();
    localizedUrl.pathname = `/${cookieLocale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(localizedUrl);
  }

  // Prefer an explicit browser language over a coarse country inference. This
  // also serves German-speaking travellers outside DACH without involving SEO
  // crawlers, whose stable canonical URLs must remain crawlable.
  const browserLocale = preferredPublishedLocale(request.headers.get("accept-language"));
  if (isDocumentNavigation(request) && !isSearchCrawler(request) && !hasManualLocalePreference && browserLocale) {
    return geoLocaleRedirect(request, pathname, browserLocale);
  }

  if (
    isDocumentNavigation(request) &&
    !isSearchCrawler(request) &&
    !hasManualLocalePreference &&
    defaultsToGermanByCountry(request.headers.get("x-vercel-ip-country"))
  ) {
    return geoLocaleRedirect(request, pathname, "de");
  }

  if (
    isDocumentNavigation(request) &&
    !isSearchCrawler(request) &&
    !hasManualLocalePreference &&
    defaultsToFrenchByCountry(request.headers.get("x-vercel-ip-country"))
  ) {
    return geoLocaleRedirect(request, pathname, "fr");
  }

  if (
    isDocumentNavigation(request) &&
    !isSearchCrawler(request) &&
    !hasManualLocalePreference &&
    isPublishedLocale("pt") &&
    defaultsToPortugueseByCountry(request.headers.get("x-vercel-ip-country"))
  ) {
    return geoLocaleRedirect(request, pathname, "pt");
  }

  if (
    isDocumentNavigation(request) &&
    !isSearchCrawler(request) &&
    !hasManualLocalePreference &&
    defaultsToSpanishByCountry(request.headers.get("x-vercel-ip-country"))
  ) {
    return geoLocaleRedirect(request, pathname, "es");
  }

  if (hasSavedLocale && cookieLocale !== DEFAULT_LOCALE) {
    const localizedUrl = request.nextUrl.clone();
    localizedUrl.pathname = `/${cookieLocale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(localizedUrl);
  }

  return protectNonPublicSearch(NextResponse.next({
    request: { headers: withLocaleHeader(request, DEFAULT_LOCALE, pathname) },
  }), pathname);
}

export const config = {
  matcher: ["/:path*"],
};
