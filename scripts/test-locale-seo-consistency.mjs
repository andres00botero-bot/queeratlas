import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server.js";
import { canonicalCityPathname } from "../src/lib/i18n/localeRouting.js";
import { localizeVenueEditorial } from "../src/lib/venueEditorialTranslations.js";
import { VENUE_EDITORIAL_TRANSLATIONS } from "../src/lib/venueEditorialTranslations.data.js";
import { venueLocaleCopy } from "../src/lib/seo/localeListingCopy.js";
import { venueIntelText } from "../src/lib/i18n/venueIntelCopy.js";

const root = new URL("../", import.meta.url);
const source = readFileSync(new URL("src/proxy.js", root), "utf8").replace(/from "([^"]+)"/g, (match, specifier) => {
  if (specifier === "next/server") return `from "${new URL("node_modules/next/server.js", root).href}"`;
  if (specifier.startsWith("@/")) return `from "${new URL(`src/${specifier.slice(2)}.js`, root).href}"`;
  return match;
});
const { proxy } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

for (const locale of ["", "/en", "/de", "/es", "/fr", "/pt"]) {
  for (const suffix of ["", "/venues/crew-club-dc--2610", "/events/event_slug--seed_event_1", "/services/massage--44", "/discover/queer-bars"]) {
    const path = `${locale}/washington_dc${suffix}`;
    const target = `${locale}/washington-dc${suffix}`;
    assert.equal(canonicalCityPathname(path), target);
    assert.equal(canonicalCityPathname(target), target, "Canonical paths must not loop");
    const response = proxy(new NextRequest(`https://www.queeratlas.app${path}?eventId=seed_event_1&section=events`, {
      headers: { "user-agent": "Googlebot", cookie: "qa_locale=es; qa_locale_preference=manual" },
    }));
    assert.equal(response.status, 308);
    assert.equal(response.headers.get("location"), `https://www.queeratlas.app${target.replace(/^\/en(?=\/)/, "")}?eventId=seed_event_1&section=events`);
  }
}
for (const path of ["/api/some_route", "/_next/some_asset", "/some_image.png", "/de/manila/venues/rampa-club--1022", "/auth/callback"]) {
  assert.equal(canonicalCityPathname(path), path);
}
for (const [id, entry] of Object.entries(VENUE_EDITORIAL_TRANSLATIONS)) {
  const { description, ...intel } = entry.source;
  const original = { id, city: entry.city.replaceAll("-", "_"), description, type: "sauna", location: "1321 14th Street NW", venue_intel: { ...intel, source_urls: ["https://example.com"], topic_evidence: { queue_wait: { status: "verified" } } } };
  const before = JSON.stringify(original);
  assert.equal(localizeVenueEditorial(original, "en"), original);
  for (const locale of ["de", "es", "fr", "pt"]) {
    const translated = localizeVenueEditorial(original, locale);
    assert.equal(translated.description, entry.locales[locale].description);
    assert.equal(translated.descriptionLocale, locale);
    for (const key of Object.keys(intel)) {
      assert.equal(translated.venue_intel[key], entry.locales[locale][key]);
      assert.ok(translated.venue_intel[key].length <= 320, "Translated intelligence must fit the existing field limit");
    }
    assert.deepEqual(translated.venue_intel.source_urls, original.venue_intel.source_urls);
    assert.deepEqual(translated.venue_intel.topic_evidence, original.venue_intel.topic_evidence);
    const stale = localizeVenueEditorial({ ...original, description: "Updated source", venue_intel: { ...original.venue_intel, queue_wait: "Updated queue" } }, locale);
    assert.equal(stale.description, "Updated source");
    assert.equal(stale.venue_intel.queue_wait, "Updated queue");
    assert.equal(stale.venue_intel.best_nights, entry.locales[locale].best_nights);
    const copy = venueLocaleCopy(locale, "Crew Club DC", "Washington, DC", translated);
    assert.ok(copy.description.length <= 165);
    assert.ok(copy.title.includes("Sauna"));
    assert.notEqual(venueIntelText(locale, "Know before you go"), "Know before you go");
  }
  assert.equal(JSON.stringify(original), before, "Localization must never mutate original data");
  const wrongCity = { ...original, city: "another_city" };
  assert.equal(localizeVenueEditorial(wrongCity, "de"), wrongCity);
}
for (const route of ["venues", "events", "services"]) {
  const detail = readFileSync(new URL(`src/app/[city]/${route}/[slug]/page.js`, root), "utf8");
  assert.doesNotMatch(detail, /robots:\s*[^\n]*!isFrench/);
}
const sitemap = readFileSync(new URL("src/lib/seo/sitemapEntries.js", root), "utf8");
assert.ok(!/excludedLocales:.*\["fr"\]/.test(sitemap.slice(sitemap.indexOf("export async function getVenueSitemapEntries"))), "Entity sitemaps must match entity robots policy");
console.log("Locale SEO consistency passed: 30 actual proxy redirects, preserved language/query/IDs, 12 reviewed translations, stale-source protection and matching French policy.");
