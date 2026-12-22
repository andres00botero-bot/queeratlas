import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server.js";
import { resolveAutomaticLocale } from "../src/lib/i18n/localeNegotiation.js";

const cases = [
  ["en-US,en;q=0.9,de;q=0.5", "DE", "en"],
  ["en,de;q=0", "DE", "en"],
  ["de;q=0.4,en;q=0.9", "DE", "en"],
  ["de-DE,de;q=0.9,en;q=0.8", "US", "de"],
  ["fr-CA,fr;q=0.9,en;q=0.8", "DE", "fr"],
  ["sv-SE,sv;q=0.9,en;q=0.8,de;q=0.7", "SE", "en"],
  ["pt-BR,pt;q=0.9,en;q=0.8", "US", "pt"],
  ["es-MX,es;q=0.9", "DE", "es"],
  ["fr;q=0.6,de;q=0.6", "DE", "fr"],
  ["EN-us;Q=1,DE;q=0.9", "DE", "en"],
  ["de;q=0", "DE", "en"],
  ["fr;q=0", "FR", "en"],
  ["de;q=1.5,en;q=0.8", "DE", "en"],
  ["de;q=garbage,en", "DE", "en"],
  ["de;q=0;q=1,en", "DE", "en"],
  ["de;q=,en", "DE", "en"],
  ["de;q=0.9999,en;q=0.8", "DE", "en"],
  ["en;q=0,de;q=0.5", "US", "de"],
  ["de-DE;q=0.7,de;q=0.9,en;q=0.8", "US", "de"],
  ["*", "DE", "de"],
  ["*,de;q=0", "DE", "en"],
  ["*;q=0,en;q=0.8", "DE", "en"],
  ["*;q=0", "DE", "en"],
  ["", "DE", "de"], ["", "FR", "fr"], ["", "BR", "pt"],
  ["", "ES", "es"], ["", "SE", "en"], ["", "", "en"],
  ["sv-SE,sv", "FR", "fr"],
];
for (const [acceptLanguage, countryCode, expected] of cases) {
  assert.equal(resolveAutomaticLocale({ acceptLanguage, countryCode }), expected, `${acceptLanguage} / ${countryCode}`);
}

const root = new URL("../", import.meta.url);
const source = readFileSync(new URL("src/proxy.js", root), "utf8").replace(/from "([^"]+)"/g, (match, specifier) => {
  if (specifier === "next/server") return `from "${new URL("node_modules/next/server.js", root).href}"`;
  if (specifier.startsWith("@/")) return `from "${new URL(`src/${specifier.slice(2)}.js`, root).href}"`;
  return match;
});
const { proxy } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const request = (path, headers = {}) => proxy(new NextRequest(`https://www.queeratlas.app${path}`, { headers }));
const paths = ["/", "/stockholm", "/berlin/directory", "/stockholm/venues/club--84", "/stockholm/events/night--1813", "/stockholm/services/guide--10", "/stockholm/discover/queer-bars", "/hotels", "/events/calendar", "/now/collections", "/community", "/favorites"];
let routingCases = 0;
for (const path of paths) {
  for (const locale of ["en", "es", "fr", "de", "pt"]) {
    for (const navigation of [{ accept: "text/html", "sec-fetch-dest": "document" }, { accept: "text/x-component", rsc: "1" }]) {
      const manual = request(path + "?eventId=123&section=events", {
        ...navigation, cookie: `qa_locale=${locale}; qa_locale_preference=manual`,
        "accept-language": "fr-CA,fr;q=0.9,de;q=0.8", "x-vercel-ip-country": "DE",
      });
      assert.equal(manual.headers.get("location"), locale === "en" ? null : `https://www.queeratlas.app/${locale}${path === "/" ? "" : path}?eventId=123&section=events`);
      if (locale === "en") assert.equal(manual.headers.get("x-middleware-request-x-qa-locale"), "en");
      else assert.equal(manual.headers.get("cache-control"), "private, no-store");
      routingCases++;
    }
  }
  const english = request(path, { cookie: "qa_locale=de", "accept-language": "en-US,en;q=0.9,de;q=0.5", "x-vercel-ip-country": "DE" });
  assert.equal(english.headers.get("location"), null, "English browser beats legacy automatic cookie and country");
  assert.equal(english.headers.get("x-middleware-request-x-qa-locale"), "en");
  const german = request(path, { "accept-language": "de-DE,de;q=0.9,en;q=0.8" });
  assert.equal(german.headers.get("location"), `https://www.queeratlas.app/de${path === "/" ? "" : path}`);
  for (const agent of ["Googlebot", "bingbot", "Applebot"]) {
    const crawler = request(path, { "user-agent": agent, cookie: "qa_locale=de; qa_locale_preference=manual", "accept-language": "de-DE", "x-vercel-ip-country": "DE" });
    assert.equal(crawler.headers.get("location"), null, "Crawlers see stable canonical English");
  }
}
const manualEnglish = "qa_locale=en; qa_locale_preference=manual";
const translated = request("/de/stockholm?eventId=1813", { cookie: manualEnglish });
assert.equal(translated.headers.get("x-middleware-rewrite"), "https://www.queeratlas.app/stockholm?eventId=1813");
assert.equal(translated.headers.get("x-middleware-request-x-qa-locale"), "de");
assert.equal(translated.headers.get("set-cookie"), null, "Following a translated link must not overwrite manual English");
assert.equal(request("/stockholm", { cookie: manualEnglish, "accept-language": "de" }).headers.get("location"), null);
const explicitEnglish = request("/en/stockholm?eventId=1813", { cookie: "qa_locale=de; qa_locale_preference=manual", "accept-language": "de" });
assert.equal(explicitEnglish.headers.get("location"), "https://www.queeratlas.app/stockholm?eventId=1813");
assert.equal(explicitEnglish.cookies.get("qa_locale").value, "en");
assert.equal(explicitEnglish.cookies.get("qa_locale_preference").value, "manual");
assert.equal(explicitEnglish.headers.get("cache-control"), "private, no-store");
assert.equal(request("/stockholm", { cookie: "qa_locale=unknown; qa_locale_preference=manual", "accept-language": "fr" }).headers.get("location"), "https://www.queeratlas.app/fr/stockholm");
assert.equal(request("/stockholm", { cookie: "qa_locale=de" }).headers.get("location"), null, "An old automatic language cannot become a permanent preference");
for (const path of ["/api/search?q=stockholm", "/api/admin/events/venue", "/_next/static/app.js", "/sw.js", "/sitemap.xml", "/monitoring"]) {
  const result = request(path, { cookie: "qa_locale=de; qa_locale_preference=manual", "accept-language": "de" });
  assert.equal(result.headers.get("location"), null);
  assert.equal(result.headers.get("set-cookie"), null);
}
// Re-entering proxy after a localized rewrite retains its request locale.
assert.equal(request("/stockholm", { cookie: manualEnglish, "x-qa-locale": "de", "x-qa-pathname": "/stockholm" }).headers.get("x-middleware-request-x-qa-locale"), "de");
console.log(`Locale negotiation passed: ${cases.length} language cases; ${routingCases} manual-choice/document/client-navigation cases across ${paths.length} Atlas route types; translated links, legacy cookies, crawlers, resources and rewrite continuity.`);
