import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getLocalizedCityClusterTopic, listCityClusterTopics } from "../src/lib/seo/cityClusters.js";
import { getTopicHub, listTopicHubs } from "../src/lib/seo/topicHubs.js";
import { keywordOwnership, getCityKeywordOwnership } from "../src/lib/seo/keywordOwnership.js";
import { queryLandingMap } from "../src/lib/seo/queryLandingMap.js";
import { venueCategoryTopic, venueCategoryPath, relatedCategoryKeys, cityTopicHeading, localizedIntentHref, eventDateLabel, shortSearchDescription } from "../src/lib/seo/intentLinks.js";
import { intentUiCopy } from "../src/lib/seo/intentUiCopy.js";
import { hubFaqCopy } from "../src/lib/seo/hubIntentCopy.js";
import { canonicalPublicPathname } from "../src/lib/seo/routePolicy.js";
import { evaluateVenueSeoQuality } from "../src/lib/seo/entityIndexing.js";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const topics = listCityClusterTopics();
const keys = new Set(topics.map((topic) => topic.key));
assert.equal(keys.size, 16);
for (const locale of ["en", "es", "de", "fr", "pt"]) {
  const headings = new Set();
  for (const { key } of topics) {
    const topic = getLocalizedCityClusterTopic(key, locale);
    assert.ok(topic.title && topic.summary.length >= 80, `${locale}/${key} meaningful category introduction`);
    assert.ok(topic.keyphrases.length >= 3, "Preserve the existing indexability threshold");
    const heading = cityTopicHeading(topic.title, "Berlin", locale);
    assert.ok(!headings.has(heading), "Categories must retain distinct headings");
    headings.add(heading);
    for (const related of relatedCategoryKeys(key)) assert.ok(related !== key && keys.has(related));
  }
  for (const type of ["hotel", "bar", "club", "cafe", "sauna", "store", "restaurant", "cruise_club", "cruising_area"]) {
    const path = venueCategoryPath("washington_dc", type, locale);
    assert.equal(canonicalPublicPathname(path), path);
    const topic = venueCategoryTopic(type);
    assert.ok(topic ? keys.has(topic) : path.endsWith("/directory"));
  }
  assert.ok(intentUiCopy(locale).eventAbout);
  assert.ok(eventDateLabel({ startDate: "2027-01-03", endDate: "2027-01-04" }, locale).includes("2027"));
  const faq = hubFaqCopy(locale, 4, 12);
  assert.equal(faq.length, 3);
  assert.ok(faq.some((entry) => entry.answer.includes("4") && entry.answer.includes("12")));
  for (const { key } of listTopicHubs()) assert.ok(getTopicHub(key, locale).description.length >= 90);
}
assert.equal(eventDateLabel({ startDate: "unknown" }), "");
assert.equal(eventDateLabel({ startDate: "2027-02-30" }), "");
assert.equal(localizedIntentHref("/events?city=new_york#calendar", "fr"), "/fr/events/calendar?city=new_york#calendar");
assert.equal(localizedIntentHref("https://example.com", "de"), "https://example.com");
assert.equal(shortSearchDescription("A ".repeat(200)).length <= 165, true);
assert.equal(getCityKeywordOwnership("Berlin").primary, "gay Berlin guide");
assert.equal(keywordOwnership.events.ownerPage, "/events/calendar");
assert.equal(queryLandingMap.nowIntent.landing, "/now/news");
assert.ok(!queryLandingMap.nowIntent.queries.some((value) => /safe|safety/i.test(value)));
assert.equal(queryLandingMap.guideIntent.landing, "/lgbtq-travel-guide");
assert.equal(evaluateVenueSeoQuality({ id: 84, city: "berlin", name: "Hotel", type: "hotel" }).indexable, true);

// Test actual hub routing with a small inventory, without network/database reads.
// In particular: unfeatured/dynamic cities, protected cities, no-event fallbacks,
// locale eligibility and grouping must not depend on the old curated eight cities.
let source = read("src/lib/seo/topicHubRoutes.js").replace(/import\s+"server-only";\s*/g, "").replace(/import[\s\S]*?from\s+["'][^"']+["'];\s*/g, "");
const fixtures = {
  venues: ["berlin", "lisbon", "new_city", "protected_city", "not_indexed"].map((city) => ({ id: city, city, type: "bar" })).concat([{ id: 84, city: "berlin", type: "hotel" }]),
  events: [{ id: 1, city: "lisbon" }], services: [],
};
const prefix = `
import {getTopicHub} from '${new URL("src/lib/seo/topicHubs.js", root).href}';
import {getLocalizedCityClusterTopic} from '${new URL("src/lib/seo/cityClusters.js", root).href}';
import {intentUiCopy} from '${new URL("src/lib/seo/intentUiCopy.js", root).href}';
import {cityPath} from '${new URL("src/lib/cityRouting.js", root).href}';
const cache=(fn)=>fn;
const inventory=${JSON.stringify(fixtures)};
const loadSeoEntityInventory=async()=>inventory;
const listCityRegistry=async()=>['berlin','lisbon','new_city','protected_city'].map(key=>({key}));
const normalizeCitySlug=(value)=>String(value).replaceAll('-','_');
const humanizeCityKey=(value)=>value;
const isVenueAccessRestricted=(city)=>city==='protected_city';
const citySearchLocales=(city)=>city==='new_city'?['en']:['en','es','de','fr','pt'];
const selectCityDiscoveryResults=({city,topic,places,events,services})=>{
 if(![...places,...events,...services].every(row=>row.city===city))throw Error('Cross-city inventory leak');
 return {indexable: topic==='queer-bars' && places.some(row=>row.type==='bar')};
};
const evaluateCityDiscoveryIndexability=({discovery})=>({indexable:discovery.indexable});
`;
const hubs = await import(`data:text/javascript;base64,${Buffer.from(prefix + source).toString("base64")}`);
const nightlife = await hubs.loadIndexableTopicHubRoutes("nightlife", "en");
assert.deepEqual(new Set(nightlife.map((route) => route.city)), new Set(["berlin", "lisbon", "new_city"]));
assert.ok(nightlife.every((route) => canonicalPublicPathname(route.href) === route.href));
assert.ok(!(await hubs.loadIndexableTopicHubRoutes("nightlife", "fr")).some((route) => route.city === "new_city"));
const events = await hubs.loadIndexableTopicHubRoutes("events", "en");
assert.equal(events.length, 1);
assert.equal(events[0].href, "/lisbon?section=events");
assert.equal((await hubs.loadIndexableTopicHubRoutes("hotels", "fr"))[0].href, "/berlin/discover/queer-hotels");
for (const path of ["src/app/gay-guide/page.js", "src/app/queer-guide/page.js"]) assert.ok(read(path).includes('href="/lgbtq-travel-guide"'));
assert.ok(read("src/components/seo/HotelDirectory.js").includes("<details"));
assert.ok(read("src/components/city/VenueDetailPage.js").includes("HotelKnowBeforeYouGo"));
assert.ok(read("src/components/city/VenueDetailPage.js").includes("VenueUpcomingEvents"));
console.log("Search intent templates passed: 16 categories × 5 locales, distinct roles, contextual links, date integrity, hotels and all eligible-city hub routing.");
