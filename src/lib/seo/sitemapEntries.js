import { isVenueAccessRestricted } from "@/lib/venueAccessPolicy";
import { listCityRegistry } from "@/lib/server/cityRegistry";
import { cityPath } from "@/lib/cityRouting";
import { listCityClusterTopics } from "@/lib/seo/cityClusters";
import { buildEventPath, buildServicePath, buildVenuePath } from "@/lib/seo/entitySlug";
import { resolveEntityLastModified } from "@/lib/seo/entityIndexing";
import { loadSeoEntityInventory } from "@/lib/seo/entityInventory";
import {
  selectCityDiscoveryResults,
} from "@/lib/seo/cityDiscoveryData";
import { evaluateCityDiscoveryIndexability } from "@/lib/seo/cityDiscoveryQuality";
import { listSeoReports } from "@/lib/seo/reportsIndex";
import { listTopicHubs } from "@/lib/seo/topicHubs";
import {
  evaluateTopicHubIndexability,
  loadIndexableTopicHubRoutes,
} from "@/lib/seo/topicHubRoutes";
import { QA_SITE_URL } from "@/lib/seo/sitemapXml";
import { localePath } from "@/lib/seo/localizedSeo";
import { getSearchReadyLocales } from "@/lib/i18n/localeSeoRollout";
import { normalizeCitySlug } from "@/lib/seo/entitySlug";
import { ATLAS_COLLECTIONS } from "@/lib/atlasCollections";
import { QARI_PUBLIC_PROFILES } from "@/lib/qariPublicProfiles";
import { qariCountryPath } from "@/lib/qariRoutes";
import { getPublishedNews } from "@/lib/publicNewsData";
import { canonicalPublicPathname, routeSearchLocales } from "./routePolicy.js";
import { citySearchLocales } from "./cityLocaleIndexing.js";

const CLUSTER_INTENT_PRIORITY = {
  events: 0.88,
  safety: 0.87,
  nightlife: 0.84,
  community: 0.82,
  daylife: 0.8,
};

function newestDate(rows = []) {
  let newest = null;
  for (const row of rows) {
    const date = resolveEntityLastModified(row);
    if (date && (!newest || date > newest)) newest = date;
  }
  return newest;
}

function entryWithDate(entry, date) {
  return date ? { ...entry, lastModified: date } : entry;
}

function canonicalEntries(entries = []) {
  const seen = new Set();
  return entries.flatMap((entry) => {
    try {
      const url = new URL(String(entry?.url || ""));
      const isCanonicalOrigin = url.origin === QA_SITE_URL;
      const hasVariantSuffix = Boolean(url.search || url.hash);
      if (!isCanonicalOrigin || hasVariantSuffix) return [];
      url.pathname = canonicalPublicPathname(url.pathname);
      if (seen.has(url.href)) return [];
      seen.add(url.href);
      return [{ ...entry, url: url.href }];
    } catch {
      return [];
    }
  });
}

function withLanguageAlternates(entries = [], { locales = getSearchReadyLocales() } = {}) {
  const searchReadyLocales = new Set(locales);
  return entries.flatMap(({ excludedLocales = [], ...entry }) => {
    const englishUrl = String(entry.url || "");
    if (!englishUrl.startsWith(QA_SITE_URL)) return [];
    const path = canonicalPublicPathname(englishUrl.slice(QA_SITE_URL.length) || "/");
    const canonicalEnglishUrl = `${QA_SITE_URL}${path === "/" ? "/" : path}`;
    const languages = { en: canonicalEnglishUrl, "x-default": canonicalEnglishUrl };
    const variants = [{ ...entry, url: canonicalEnglishUrl, languages }];
    for (const language of routeSearchLocales(path, getSearchReadyLocales()).filter((locale) => locale !== "en")) {
      if (!searchReadyLocales.has(language) || excludedLocales.includes(language)) continue;
      const localizedUrl = `${QA_SITE_URL}${localePath(path, language)}`;
      languages[language] = localizedUrl;
      variants.push({ ...entry, url: localizedUrl, languages });
    }
    return variants;
  });
}

export async function getPageSitemapEntries() {
  const [inventory, newsResponse, registryCities] = await Promise.all([
    loadSeoEntityInventory(),
    getPublishedNews(),
    listCityRegistry({ indexableOnly: true }),
  ]);
  const cityKeys = registryCities.map((city) => city.key);
  const allEntities = [...inventory.venues, ...inventory.events, ...inventory.services];
  const cityDates = new Map();
  for (const city of cityKeys) {
    cityDates.set(city, newestDate(allEntities.filter((row) => normalizeCitySlug(row?.city) === city)));
  }

  const staticRoutes = [
    "",
    "/cities",
    "/qari",
    "/events",
    "/events/calendar",
    "/events/off-grid",
    "/now",
    "/now/news",
    "/now/rankings",
    "/now/data",
    "/now/collections",
    "/now/voices",
    "/events/happening-soon",
    "/gay-guide",
    "/queer-guide",
    "/lgbtq-travel-guide",
    "/dictionary",
    "/topics",
    "/reports",
    "/terms",
    "/privacy",
    "/community-policy",
    "/about",
    "/editorial-policy",
    "/verification",
    "/sources-and-reviews",
    "/corrections",
    "/contributors",
    "/contact",
  ];

  const staticEntries = staticRoutes.map((route) => ({
    url: `${QA_SITE_URL}${route}`,
    changeFrequency: route === "" || route === "/now/news" ? "daily" : "weekly",
    priority: route === "" ? 1 : route === "/now/news" ? 0.95 : ["/cities", "/events/calendar"].includes(route) ? 0.9 : route === "/dictionary" ? 0.82 : 0.75,
  }));

  const cityEntries = cityKeys.filter((city) => !isVenueAccessRestricted(city)).map((city) => entryWithDate({
    url: `${QA_SITE_URL}${cityPath(city)}`,
    excludedLocales: getSearchReadyLocales().filter((locale) => !citySearchLocales(city).includes(locale)),
    changeFrequency: "weekly",
    priority: 0.9,
  }, cityDates.get(city)));

  const clusterTopics = listCityClusterTopics().map((topic) => ({
    key: topic.key,
    intent: String(topic.intent || "").trim().toLowerCase(),
  }));
  const todayIso = new Date().toISOString().slice(0, 10);
  const cityClusterEntries = cityKeys.flatMap((city) => {
    const places = inventory.venues.filter((row) => normalizeCitySlug(row?.city) === city);
    const events = inventory.events.filter((row) => normalizeCitySlug(row?.city) === city);
    const services = inventory.services.filter((row) => normalizeCitySlug(row?.city) === city);

    return clusterTopics.flatMap((topic) => {
      const discovery = selectCityDiscoveryResults({
        city,
        topic: topic.key,
        places,
        events,
        services,
        todayIso,
      });
      const quality = evaluateCityDiscoveryIndexability({ topic: topic.key, discovery });
      if (!quality.indexable) return [];
      return [entryWithDate({
        url: `${QA_SITE_URL}${cityPath(city)}/discover/${topic.key}`,
        changeFrequency: "weekly",
        excludedLocales: getSearchReadyLocales().filter((locale) => !citySearchLocales(city, { discovery: true, hotels: topic.key === "queer-hotels" }).includes(locale)),
        priority: CLUSTER_INTENT_PRIORITY[topic.intent] || 0.8,
      }, cityDates.get(city))];
    });
  });

  const topicHubEntries = (await Promise.all(listTopicHubs().map(async (hub) => {
    const routes = await loadIndexableTopicHubRoutes(hub.key);
    const quality = evaluateTopicHubIndexability({ hub, routes });
    if (!quality.indexable) return null;
    return {
      url: `${QA_SITE_URL}/topics/${hub.key}`,
      changeFrequency: "weekly",
      priority: 0.86,
    };
  }))).filter(Boolean);

  const reportEntries = listSeoReports().map((report) => ({
    url: `${QA_SITE_URL}/reports/${report.slug}`,
    ...(report.updatedAt ? { lastModified: new Date(report.updatedAt) } : {}),
    changeFrequency: "monthly",
    priority: 0.83,
  }));

  const qariEntries = QARI_PUBLIC_PROFILES.map((profile) => ({
    url: `${QA_SITE_URL}${qariCountryPath(profile.country)}`,
    ...(profile.reviewedAt ? { lastModified: new Date(profile.reviewedAt) } : {}),
    changeFrequency: "monthly",
    priority: 0.78,
  }));

  const collectionEntries = ATLAS_COLLECTIONS.map((collection) => ({
    url: `${QA_SITE_URL}${collection.href}`,
    ...(collection.updatedAt ? { lastModified: new Date(collection.updatedAt) } : {}),
    changeFrequency: "monthly",
    priority: 0.82,
  }));

  const newsArticleEntries = (newsResponse?.items || []).map((article) =>
    entryWithDate(
      {
        url: `${QA_SITE_URL}/now/news/${encodeURIComponent(String(article.id))}`,
        changeFrequency: "monthly",
        priority: 0.8,
      },
      article.createdAt || article.date ? new Date(article.createdAt || article.date) : null
    )
  );

  return canonicalEntries(withLanguageAlternates([
    ...staticEntries,
    ...cityEntries,
    ...cityClusterEntries,
    ...topicHubEntries,
    ...reportEntries,
    ...qariEntries,
    ...collectionEntries,
    ...newsArticleEntries,
  ]));
}

export async function getVenueSitemapEntries() {
  const [{ venues }, registryCities] = await Promise.all([
    loadSeoEntityInventory(),
    listCityRegistry({ indexableOnly: true }),
  ]);
  const indexableCities = new Set(registryCities.map((city) => city.key));
  return canonicalEntries(withLanguageAlternates(venues.filter((venue) => venue.type === "hotel" || indexableCities.has(normalizeCitySlug(venue?.city))).map((venue) => entryWithDate({
    url: `${QA_SITE_URL}${buildVenuePath(venue.city, venue)}`,
    changeFrequency: "monthly",
    priority: 0.72,
  }, resolveEntityLastModified(venue))), { locales: getSearchReadyLocales() }));
}

export async function getEventSitemapEntries() {
  const [{ events }, registryCities] = await Promise.all([
    loadSeoEntityInventory(),
    listCityRegistry({ indexableOnly: true }),
  ]);
  const indexableCities = new Set(registryCities.map((city) => city.key));
  return canonicalEntries(withLanguageAlternates(events.filter((event) => indexableCities.has(normalizeCitySlug(event?.city))).map((event) => entryWithDate({
    url: `${QA_SITE_URL}${buildEventPath(event.city, event)}`,
    changeFrequency: "daily",
    priority: 0.76,
  }, resolveEntityLastModified(event))), { locales: getSearchReadyLocales() }));
}

export async function getServiceSitemapEntries() {
  const [{ services }, registryCities] = await Promise.all([
    loadSeoEntityInventory(),
    listCityRegistry({ indexableOnly: true }),
  ]);
  const indexableCities = new Set(registryCities.map((city) => city.key));
  return canonicalEntries(withLanguageAlternates(services.filter((service) => indexableCities.has(normalizeCitySlug(service?.city))).map((service) => entryWithDate({
    url: `${QA_SITE_URL}${buildServicePath(service.city, service)}`,
    changeFrequency: "monthly",
    priority: 0.68,
  }, resolveEntityLastModified(service))), { locales: getSearchReadyLocales() }));
}
