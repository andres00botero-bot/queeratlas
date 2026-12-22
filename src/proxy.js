import { NextResponse } from "next/server";
import { DEFAULT_LOCALE, getPublishedLocales, isSupportedLocale, normalizeLocale } from "@/lib/i18n/locales";
import { resolveAutomaticLocale } from "@/lib/i18n/localeNegotiation";
import { isLocaleSearchReady } from "@/lib/i18n/localeSeoRollout";
import { canonicalPublicPathname, isNonPublicSearchRoute } from "@/lib/seo/routePolicy";

const LOCALE_COOKIE = "qa_locale";
const LOCALE_PREFERENCE_COOKIE = "qa_locale_preference";
const PUBLISHED_LOCALE_CODES = new Set(getPublishedLocales().map((locale) => locale.code));

function isPublishedLocale(locale) {
  return PUBLISHED_LOCALE_CODES.has(normalizeLocale(locale, ""));
}

function withLocaleHeader(request, locale, pathname = "/") {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-qa-locale", locale);
  requestHeaders.set("x-qa-pathname", pathname || "/");
  return requestHeaders;
}

function annotateLocale(response, locale) {
  if (!isLocaleSearchReady(locale)) {
    response.headers.set("X-Robots-Tag", "noindex, follow");
  }
  return response;
}

function protectNonPublicSearch(response, pathname) {
  if (isNonPublicSearchRoute(pathname)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

function isSearchCrawler(request) {
  return /(?:bot|crawler|spider|slurp|bingpreview)/i.test(request.headers.get("user-agent") || "");
}

function localeRedirect(request, pathname, locale) {
  const localizedUrl = request.nextUrl.clone();
  localizedUrl.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  const response = NextResponse.redirect(localizedUrl);
  // Cookie/browser/country choices must never be shared with another visitor.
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
      annotateLocale(response, DEFAULT_LOCALE);
      response.cookies.set(LOCALE_COOKIE, DEFAULT_LOCALE, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
      response.cookies.set(LOCALE_PREFERENCE_COOKIE, "manual", { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
      response.headers.set("Cache-Control", "private, no-store");
    }
    return response;
  }

  if (urlLocale && isPublishedLocale(urlLocale)) {
    const internalUrl = request.nextUrl.clone();
    internalUrl.pathname = `/${segments.slice(1).join("/")}` || "/";
    // A translated link chooses this page's language, not a new saved preference.
    return protectNonPublicSearch(annotateLocale(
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
  const hasManualLocalePreference = hasSavedLocale && request.cookies.get(LOCALE_PREFERENCE_COOKIE)?.value === "manual";
  // Only the language selectors (or explicit /en entry) save a manual choice.
  // Legacy auto cookies are ignored, including ones set during locale audits.
  // Apply the same decision to document, client navigation and prefetch requests.
  const locale = isSearchCrawler(request) ? DEFAULT_LOCALE : hasManualLocalePreference ? cookieLocale : resolveAutomaticLocale({
    acceptLanguage: request.headers.get("accept-language"),
    countryCode: request.headers.get("x-vercel-ip-country"),
  });
  if (locale !== DEFAULT_LOCALE) return localeRedirect(request, pathname, locale);

  return protectNonPublicSearch(NextResponse.next({
    request: { headers: withLocaleHeader(request, DEFAULT_LOCALE, pathname) },
  }), pathname);
}

export const config = {
  matcher: ["/:path*"],
};
