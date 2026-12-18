import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server.js";
import { canonicalPublicPathname, routeSearchLocales } from "../src/lib/seo/routePolicy.js";
import { localizedAlternates, localePath } from "../src/lib/seo/localizedSeo.js";
import { citySearchLocales } from "../src/lib/seo/cityLocaleIndexing.js";
import { buildUrlSetXml } from "../src/lib/seo/sitemapXml.js";

const root = new URL("../", import.meta.url);
const source = readFileSync(new URL("src/proxy.js", root), "utf8").replace(/from "([^"]+)"/g, (match, specifier) => {
  if (specifier === "next/server") return `from "${new URL("node_modules/next/server.js", root).href}"`;
  if (specifier.startsWith("@/")) return `from "${new URL(`src/${specifier.slice(2)}.js`, root).href}"`;
  return match;
});
const { proxy } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const languages = ["en", "es", "de", "fr", "pt"];
for (const locale of languages) {
  const prefix = locale === "en" ? "" : `/${locale}`;
  for (const [oldPath, canonical] of [["/events", "/events/calendar"], ["/now", "/now/news"], ["/compass", "/dictionary"], ["/now/happening-soon", "/events/happening-soon"]]) {
    const request = new NextRequest(`https://www.queeratlas.app/${locale}${oldPath}?city=new_york`);
    const response = proxy(request);
    assert.equal(response.status, 308);
    assert.equal(response.headers.get("location"), `https://www.queeratlas.app${prefix}${canonical}?city=new_york`);
  }
  for (const path of ["/berlin", "/berlin/venues/axel--84", "/berlin/events/pride--99", "/berlin/services/tour--77", "/topics/hotels", "/now/news/article", "/now/collections/route", "/qari/germany", "/reports/safety", "/cities"]) {
    const alternates = localizedAlternates(path, locale);
    assert.equal(alternates.canonical, `${prefix}${path}`);
    assert.equal(alternates.languages[locale], alternates.canonical);
    assert.equal(Object.keys(alternates.languages).length, 6);
    assert.equal(localePath(`${prefix}${path}?placeId=84#visit`, locale), `${prefix}${path}`);
    assert.equal(canonicalPublicPathname(alternates.canonical), alternates.canonical);
  }
  for (const privatePath of ["/admin", "/favorites", "/messages", "/search", "/community", "/ambassador", "/api/ambassador/revalidate", "/dev/rooms"]) {
    const response = proxy(new NextRequest(`https://www.queeratlas.app${prefix}${privatePath}`, { headers: { "user-agent": "Googlebot" } }));
    assert.match(response.headers.get("x-robots-tag") || "", /noindex/);
  }
}
const englishChoice = proxy(new NextRequest("https://www.queeratlas.app/en/berlin?placeId=84", { headers: { cookie: "qa_locale=de; qa_locale_preference=manual", "accept-language": "de-DE" } }));
assert.equal(englishChoice.status, 308);
assert.equal(englishChoice.cookies.get("qa_locale").value, "en");
assert.equal(englishChoice.cookies.get("qa_locale_preference").value, "manual");
const follow = proxy(new NextRequest(englishChoice.headers.get("location"), { headers: { cookie: "qa_locale=en; qa_locale_preference=manual", "accept-language": "de-DE", accept: "text/html" } }));
assert.equal(follow.status, 200, "English selection must not bounce back to German");
assert.equal(localizedAlternates("/de/dictionary", "de").canonical, "/dictionary");
assert.deepEqual(routeSearchLocales("/privacy", languages), ["en"]);
assert.equal(localizedAlternates("/washington_dc", "de", { locales: ["en", "de"] }).languages.fr, undefined);
assert.equal(localizedAlternates("/washington_dc", "de").canonical, "/de/washington-dc");
for (const city of ["berlin", "washington_dc", "manila", "malmo"]) {
  assert.ok(citySearchLocales(city).includes("en"));
  assert.deepEqual(citySearchLocales(city, { hotels: true }), ["en", "es", "de", "fr", "pt"]);
}

// Exercise the actual production sitemap transforms without database/network work.
const sitemap = readFileSync(new URL("src/lib/seo/sitemapEntries.js", root), "utf8");
const helpers = sitemap.slice(sitemap.indexOf("function canonicalEntries"), sitemap.indexOf("export async function getPageSitemapEntries"));
const imports = `import {canonicalPublicPathname,routeSearchLocales} from '${new URL("src/lib/seo/routePolicy.js", root).href}';import {localePath} from '${new URL("src/lib/seo/localizedSeo.js", root).href}';import {getSearchReadyLocales} from '${new URL("src/lib/i18n/localeSeoRollout.js", root).href}';const QA_SITE_URL='https://www.queeratlas.app';`;
const transforms = await import(`data:text/javascript;base64,${Buffer.from(imports + helpers.replaceAll("function canonicalEntries", "export function canonicalEntries").replaceAll("function withLanguageAlternates", "export function withLanguageAlternates")).toString("base64")}`);
const entries = transforms.canonicalEntries(transforms.withLanguageAlternates([
  { url: "https://www.queeratlas.app/events" }, { url: "https://www.queeratlas.app/events/calendar" },
  { url: "https://www.queeratlas.app/washington_dc/discover/queer-bars", excludedLocales: ["fr"] },
  { url: "https://www.queeratlas.app/dictionary" },
]));
assert.equal(new Set(entries.map((entry) => entry.url)).size, entries.length);
assert.equal(entries.filter((entry) => entry.url.endsWith("/dictionary")).length, 1);
for (const entry of entries) {
  assert.equal(new URL(entry.url).pathname, canonicalPublicPathname(new URL(entry.url).pathname));
  assert.equal(entry.url.includes("washington_dc"), false);
  if (entry.url.includes("washington-dc")) assert.equal(entry.languages.fr, undefined);
  for (const url of Object.values(entry.languages)) assert.equal(new URL(url).pathname, canonicalPublicPathname(new URL(url).pathname));
}
assert.ok(buildUrlSetXml(entries).includes('xmlns:xhtml='));
assert.ok(sitemap.includes("cityPath(city)}/discover/${topic.key}"));
console.log("Sitewide SEO foundation passed: route families, 5 languages, alias redirects, English-cookie flow, private robots and canonical sitemap transforms.");
