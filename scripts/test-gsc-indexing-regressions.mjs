import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluateEventSeoQuality } from "../src/lib/seo/entityIndexing.js";

function source(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

const discoveryData = source("src/lib/seo/cityDiscoveryData.js");
assert.match(discoveryData, /\(rule\.keywords \|\| \[\]\)\.filter/);

const cityLayout = source("src/app/[city]/layout.js");
assert.match(cityLayout, /if \(!coreConfig\) notFound\(\)/);
assert.doesNotMatch(cityLayout, /cityConfig\.berlin/);

const nextConfig = source("next.config.mjs");
assert.doesNotMatch(nextConfig, /type:\s*["']host["']/);

for (const route of ["venues", "events", "services"]) {
  const detail = source(`src/app/[city]/${route}/[slug]/page.js`);
  assert.match(detail, /const localizedCanonicalPath = localePath\(canonicalPath, locale\)/);
  assert.match(detail, /permanentRedirect\(localizedCanonicalPath\)/);
  assert.match(detail, /const find\w+ByParams = cache\(/);
}

for (const route of ["venues", "events", "services"]) {
  const detail = source(`src/app/[city]/${route}/[slug]/page.js`);
  assert.match(detail, /canonicalUrl = toAbsoluteUrl\(localizedCanonicalPath\)/);
  assert.match(detail, /permanentRedirect\(localePath\(lifecycle\.destinationPath, locale\)\)/);
}

const legacyDetail = source("src/app/[...legacyPath]/page.js");
assert.match(legacyDetail, /const locale = normalizeLocale\(\(await headers\(\)\)\.get\("x-qa-locale"\)\)/);
assert.match(legacyDetail, /permanentRedirect\(localePath\(lifecycle\.destinationPath, locale\)\)/);

const qariDetail = source("src/app/qari/[country]/page.js");
assert.match(qariDetail, /canonicalUrl = `\$\{QA_SITE_URL\}\$\{localePath\(canonical, locale\)\}`/);

const discoveryDetail = source("src/app/[city]/discover/[topic]/page.js");
assert.match(discoveryDetail, /alternates: localizedAlternates\(canonical, locale\)/);
assert.match(discoveryDetail, /canonicalUrl = toAbsoluteUrl\(localePath\(buildCanonicalPath\(city, topic\), locale\)\)/);
assert.match(discoveryDetail, /toAbsoluteUrl\(localePath\(entry\.href, locale\)\)/);

const eventSectionDetail = source("src/app/events/[section]/page.js");
assert.match(eventSectionDetail, /alternates: localizedAlternates\(canonical, locale\)/);
assert.ok(eventSectionDetail.includes("const url = `${QA_SITE_URL}${localePath(`/events/${section}`, locale)}`;"));

const topicHubDetail = source("src/app/topics/[topic]/page.js");
assert.match(topicHubDetail, /alternates: localizedAlternates\(canonical, locale\)/);
assert.match(topicHubDetail, /function toAbsoluteUrl\(path = "", locale\)/);

const reportDetail = source("src/app/reports/[slug]/page.js");
assert.match(reportDetail, /alternates: localizedAlternates\(canonical, locale\)/);
assert.match(reportDetail, /canonicalUrl = toAbsoluteUrl\(localePath\(canonical, locale\)\)/);

const reportsIndex = source("src/app/reports/page.js");
assert.match(reportsIndex, /alternates: localizedAlternates\("\/reports", locale\)/);
const topicsIndex = source("src/app/topics/page.js");
assert.match(topicsIndex, /alternates: localizedAlternates\("\/topics", locale\)/);

const newsArticleDetail = source("src/app/now/news/[articleId]/page.js");
assert.match(newsArticleDetail, /alternates: localizedAlternates\(canonical, locale\)/);
assert.match(newsArticleDetail, /const url = articleUrl\(article\.id, locale\)/);

const nowSectionDetail = source("src/app/now/[section]/page.js");
assert.ok(nowSectionDetail.includes("const url = `${QA_SITE_URL}${localePath(`/now/${section}`, locale)}`;"));
const qariIndex = source("src/app/qari/page.js");
assert.match(qariIndex, /url: `\$\{QA_SITE_URL\}\$\{localePath\("\/qari", locale\)\}`/);

const venueDetail = source("src/app/[city]/venues/[slug]/page.js");
assert.match(venueDetail, /filters: isDatabaseId \? \{ city, id: parsed\.id \} : \{ city \}/);
assert.doesNotMatch(venueDetail, /redirect\(buildVenueFallbackPath/);
assert.match(venueDetail, /String\(row\?\.legacy_seed_id \|\| ""\) === parsed\.id/);
assert.doesNotMatch(venueDetail, /mergeSeed/);

const eventDetail = source("src/app/[city]/events/[slug]/page.js");
assert.match(eventDetail, /\.from\("events"\)\.select\("\*"\)\.eq\("city", city\)/);

const serviceDetail = source("src/app/[city]/services/[slug]/page.js");
assert.match(serviceDetail, /\.from\("services"\)\.select\("\*"\)\.eq\("city", city\)/);

const authority = source("src/lib/seo/entityAuthority.js");
assert.doesNotMatch(authority, /SearchAction|search_term_string/);

const sitemapEntries = source("src/lib/seo/sitemapEntries.js");
assert.match(sitemapEntries, /function canonicalEntries/);
assert.match(sitemapEntries, /url\.origin === QA_SITE_URL/);
assert.match(sitemapEntries, /Boolean\(url\.search \|\| url\.hash\)/);
assert.match(
  sitemapEntries,
  /function withLanguageAlternates\(entries = \[\], \{ locales = getSearchReadyLocales\(\) \} = \{\}\)/,
  "Sitemap locale variants must be independently controllable.",
);
for (const sitemapFunction of ["getVenueSitemapEntries", "getEventSitemapEntries", "getServiceSitemapEntries"]) {
  const start = sitemapEntries.indexOf(`export async function ${sitemapFunction}`);
  const end = sitemapEntries.indexOf("\n}", start) + 2;
  const sitemapFunctionSource = sitemapEntries.slice(start, end);
  assert.doesNotMatch(
    sitemapFunctionSource,
    /excludedLocales: (?:isPublishedHotel\(venue\) \? \[\] : )?\["fr"\]/,
    `${sitemapFunction} must use the shared entity indexing policy without a French-only exclusion.`,
  );
}

for (const detailPath of [
  "src/app/[city]/venues/[slug]/page.js",
  "src/app/[city]/events/[slug]/page.js",
  "src/app/[city]/services/[slug]/page.js",
]) {
  assert.doesNotMatch(source(detailPath), /href=\{`\/\$\{city\}\?(?:placeId|eventId|serviceId)=/);
}

const expiredEvent = evaluateEventSeoQuality({
  id: 1,
  city: "fireisland",
  name: "Past event",
  description: "A researched event description with enough detail to pass the minimum editorial description threshold for testing.",
  link: "https://example.com/event",
  end_date: "2020-01-01",
  seo_indexable: true,
  event_intel: {
    entry_wait: "A sufficiently detailed entry wait note.",
    best_arrival: "A sufficiently detailed arrival note.",
    crowd_mix: "A sufficiently detailed crowd mix note.",
    dress_code: "A sufficiently detailed dress code note.",
    host_inclusivity: "A sufficiently detailed inclusivity note.",
  },
});
assert.equal(expiredEvent.indexable, false);
assert.ok(expiredEvent.reasons.includes("expired-event"));

console.log("GSC indexing regression checks passed.");
