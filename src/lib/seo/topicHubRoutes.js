import "server-only";

import { cache } from "react";
import { listCityRegistry } from "@/lib/server/cityRegistry";
import { cityPath } from "@/lib/cityRouting";
import { citySearchLocales } from "./cityLocaleIndexing.js";
import { isVenueAccessRestricted } from "@/lib/venueAccessPolicy";
import { getTopicHub } from "@/lib/seo/topicHubs";
import { humanizeCityKey } from "@/lib/seo/entityConsistency";
import { getLocalizedCityClusterTopic } from "./cityClusters.js";
import { intentUiCopy } from "./intentUiCopy.js";
import { normalizeCitySlug } from "@/lib/seo/entitySlug";
import { loadSeoEntityInventory } from "@/lib/seo/entityInventory";
import {
  selectCityDiscoveryResults,
} from "@/lib/seo/cityDiscoveryData";
import { evaluateCityDiscoveryIndexability } from "@/lib/seo/cityDiscoveryQuality";

function getHubClusterKeys(hub) {
  if (Array.isArray(hub?.clusterKeys) && hub.clusterKeys.length > 0) return hub.clusterKeys;
  return hub?.clusterKey ? [hub.clusterKey] : [];
}

function getHubCities(hub, cities, indexed) {
  const configured = Array.isArray(hub?.cities) ? hub.cities : [];
  return [...new Set([...configured, ...cities])].filter((city) => indexed.has(city) && !isVenueAccessRestricted(city));
}

export const loadIndexableTopicHubRoutes = cache(async (hubKey = "", locale = "en") => {
  const hub = getTopicHub(hubKey);
  if (!hub) return [];

  const inventory = await loadSeoEntityInventory();
  const registry = await listCityRegistry({ indexableOnly: true });
  const indexed = new Set(registry.map((entry) => entry.key));
  if (hub.key === "hotels") {
    const counts = new Map();
    for (const venue of inventory.venues) {
      if (String(venue.type).toLowerCase() !== "hotel" || !indexed.has(normalizeCitySlug(venue.city))) continue;
      const city = normalizeCitySlug(venue.city);
      counts.set(city, (counts.get(city) || 0) + 1);
    }
    return Array.from(counts, ([city, count]) => ({
      city, count, label: humanizeCityKey(city), clusterKey: "queer-hotels",
      routeKind: "discovery", href: `${cityPath(city)}/discover/queer-hotels`,
    })).sort((a, b) => a.label.localeCompare(b.label));
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  const clusterKeys = getHubClusterKeys(hub);
  const grouped = new Map();
  for (const [kind, rows] of [["places", inventory.venues], ["events", inventory.events], ["services", inventory.services]]) {
    for (const row of rows) {
      const city = normalizeCitySlug(row.city);
      if (!grouped.has(city)) grouped.set(city, { places: [], events: [], services: [] });
      grouped.get(city)[kind].push(row);
    }
  }

  return getHubCities(hub, grouped.keys(), indexed).flatMap((city) => {
    if (!citySearchLocales(city, { discovery: true }).includes(locale)) return [];
    const { places, events, services } = grouped.get(city) || { places: [], events: [], services: [] };

    const discoveryRoutes = clusterKeys.flatMap((clusterKey) => {
      const discovery = selectCityDiscoveryResults({
        city,
        topic: clusterKey,
        places,
        events,
        services,
        todayIso,
      });
      const quality = evaluateCityDiscoveryIndexability({ topic: clusterKey, discovery });
      if (!quality.indexable) return [];

      return [{
        city,
        clusterKey,
        routeKind: "discovery",
        href: `${cityPath(city)}/discover/${clusterKey}`,
        label: `${humanizeCityKey(city)} · ${getLocalizedCityClusterTopic(clusterKey, locale).title}`,
      }];
    });

    if (discoveryRoutes.length > 0 || hub.key !== "events" || events.length === 0) return discoveryRoutes;
    return [{
      city,
      clusterKey: "events",
      routeKind: "city-fallback",
      href: `${cityPath(city)}?section=events`,
      label: `${intentUiCopy(locale).upcoming} · ${humanizeCityKey(city)}`,
    }];
  });
});

export function evaluateTopicHubIndexability({ hub, routes = [] } = {}) {
  const descriptionLength = String(hub?.description || "").trim().length;
  const selectedCitiesCount = new Set(routes.map((route) => route.city)).size;
  const reasons = [];

  if (descriptionLength < 90) reasons.push("thin-description");
  if (selectedCitiesCount < 3) reasons.push("insufficient-city-coverage");
  if (routes.length < 6) reasons.push("insufficient-route-coverage");

  return {
    indexable: reasons.length === 0,
    reasons,
    selectedCitiesCount,
    routeCount: routes.length,
  };
}
