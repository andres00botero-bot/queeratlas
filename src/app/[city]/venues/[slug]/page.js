import { venueLocaleCopy } from "@/lib/seo/localeListingCopy";
import VenueDetailPage from "@/components/city/VenueDetailPage";
import { descriptionPlainText } from "@/lib/descriptionFormat";
import { serializeJsonLd } from "@/lib/jsonLd";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { headers } from "next/headers";
import { getCityRegistryEntry } from "@/lib/server/cityRegistry";
import { getEntityLifecycle, normalizeLifecyclePath } from "@/lib/server/entityLifecycle";
import { fetchPublicPlaces } from "@/lib/server/publicPlaceData";
import { cityNameFromConfig, normalizeCityKey } from "@/features/city/checkinFeature";
import { cityPath } from "@/lib/cityRouting";
import {
  buildVenuePath,
  normalizeCitySlug,
  parseEntitySlug,
  placeMatchesSlug,
} from "@/lib/seo/entitySlug";
import { QA_ORGANIZATION_ID, QA_WEBSITE_ID } from "@/lib/seo/entityAuthority";
import { normalizeLocale } from "@/lib/i18n/locales";
import { localePath, localizedAlternates, localizedOpenGraphUrl, openGraphLocale } from "@/lib/seo/localizedSeo";
import { isPublishedHotel, evaluateVenueSeoQuality } from "@/lib/seo/entityIndexing";
import { getEntitySearchCopy } from "@/lib/seo/entitySearchCopy";
import {
  schemaTypeForVenue,
  supportsVenueAggregateRating,
} from "@/lib/seo/venueStructuredData";
import { getMessage } from "@/lib/i18n/messages";
import { getBookingAffiliateLink } from "@/lib/bookingAffiliate";
import { localizeVenueEditorial } from "@/lib/venueEditorialTranslations";
import { shortSearchDescription, venueCategoryPath, venueCategoryTopic } from "@/lib/seo/intentLinks";

export const revalidate = 300;

function resolveCityValue(input = "") {
  return normalizeCitySlug(input);
}

const findVenueByParams = cache(async (cityParam = "", slugParam = "") => {
  const city = resolveCityValue(cityParam);
  const slug = String(slugParam || "").trim();
  if (!city || !slug) return { city, place: null };

  const coreConfig = await getCityRegistryEntry(city);
  if (!coreConfig) return { city, place: null };

  const parsed = parseEntitySlug(slug);
  const isDatabaseId = Boolean(parsed.id && !parsed.id.startsWith("seed-"));
  const { data: allPlaces } = await fetchPublicPlaces({
    filters: isDatabaseId ? { city, id: parsed.id } : { city },
  });
  const cityPlaces = (Array.isArray(allPlaces) ? allPlaces : []).filter(
    (row) => normalizeCityKey(String(row?.city || "")) === city &&
      !(String(row?.type || "").toLowerCase() === "hotel" &&
        String(row?.seo_quality_status || "").toLowerCase() === "rejected")
  );

  const byId = parsed.id
    ? cityPlaces.find(
        (row) =>
          String(row?.id || "") === parsed.id ||
          String(row?.legacy_seed_id || "") === parsed.id,
      ) || null
    : null;
  const bySlug = cityPlaces.find((row) => placeMatchesSlug(row, slug)) || null;
  const place = byId || bySlug;

  return { city, place, coreConfig };
});

function toAbsoluteUrl(path = "") {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "https://www.queeratlas.app";
  return `${String(baseUrl).replace(/\/+$/, "")}${path}`;
}

function buildPlaceJsonLd({ place, city, cityName, canonicalUrl }) {
  const maybeLat = Number(place?.lat);
  const maybeLng = Number(place?.lng);
  const hasGeo = Number.isFinite(maybeLat) && Number.isFinite(maybeLng);
  const reviewCount = Number(place?.reviewCount || 0);
  const ratingValue = Number(place?.avgRating || 0);
  const venueSchemaType = schemaTypeForVenue(place?.type);
  const canPublishAggregateRating =
    reviewCount > 0 &&
    ratingValue > 0 &&
    supportsVenueAggregateRating(place?.type);

  const payload = {
    "@context": "https://schema.org",
    // Google Review Snippet validates the parent against LocalBusiness. Keep
    // the more specific Schema.org venue type as an additional classification.
    "@type": canPublishAggregateRating ? "LocalBusiness" : venueSchemaType,
    "@id": `${canonicalUrl}#place`,
    name: String(place?.name || ""),
    description: descriptionPlainText(place?.description) || `${String(place?.name || "")} in ${cityName}.`,
    url: canonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    isPartOf: {
      "@id": QA_WEBSITE_ID,
    },
    publisher: {
      "@id": QA_ORGANIZATION_ID,
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: String(place?.location || cityName),
      addressLocality: cityName,
    },
  };

  if (canPublishAggregateRating && venueSchemaType !== "LocalBusiness") {
    payload.additionalType = `https://schema.org/${venueSchemaType}`;
  }

  if (hasGeo) {
    payload.geo = {
      "@type": "GeoCoordinates",
      latitude: maybeLat,
      longitude: maybeLng,
    };
  }

  if (place?.link) {
    payload.sameAs = [String(place.link)];
  }

  if (canPublishAggregateRating) {
    payload.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(ratingValue.toFixed(1)),
      reviewCount,
    };
  }

  return payload;
}

function buildVenueDetailBreadcrumbJsonLd({ city, cityName, place, canonicalUrl, locale }) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: toAbsoluteUrl(localePath("/", locale)) },
      { "@type": "ListItem", position: 2, name: "Cities", item: toAbsoluteUrl(localePath("/cities", locale)) },
      { "@type": "ListItem", position: 3, name: cityName, item: toAbsoluteUrl(localePath(cityPath(city), locale)) },
      { "@type": "ListItem", position: 4, name: venueCategoryTopic(place.type) ? String(place.type) : "Venues", item: toAbsoluteUrl(venueCategoryPath(city, place.type, locale)) },
      { "@type": "ListItem", position: 5, name: String(place?.name || "Venue"), item: canonicalUrl },
    ],
  };
}

function buildVenueDetailWebPageJsonLd({ cityName, canonicalUrl, placeJsonLdId }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: `Venue detail: ${cityName}`,
    isPartOf: {
      "@id": QA_WEBSITE_ID,
    },
    publisher: {
      "@id": QA_ORGANIZATION_ID,
    },
    mainEntity: {
      "@id": placeJsonLdId,
    },
  };
}

export async function generateMetadata({ params }) {
  const locale = normalizeLocale((await headers()).get("x-qa-locale"));
  const resolved = await params;
  const { city, place, coreConfig } = await findVenueByParams(resolved?.city, resolved?.slug);

  if (!place || !coreConfig) {
    return {
      title: "Venue Not Found | Queer Atlas",
      robots: { index: false, follow: false },
    };
  }

  const cityName = cityNameFromConfig(coreConfig, city);
  const canonicalPath = buildVenuePath(city, place);
  const searchCopy = getEntitySearchCopy({ kind: "venue", city, cityName, entity: place });
  const localizedPlace = localizeVenueEditorial({ ...place, city }, locale);
  const isFrench = locale === "fr";
  const hotel = isPublishedHotel(place);
  const hotelLocation = place.name.toLowerCase().includes(cityName.toLowerCase()) ? "" : ` · ${cityName}`;
  const translated = venueLocaleCopy(locale, place.name, cityName, localizedPlace);
  const title = translated?.title || (hotel ? `${place.name}${hotelLocation} | Queer Atlas Hotel Guide` : searchCopy?.title || (isFrench
    ? `${place.name} à ${cityName} | Guide des lieux Queer Atlas`
    : `${place.name} (${cityName}) | Queer Atlas Venue Guide`));
  const rawDescription = translated?.description || (hotel && !isFrench && String(place.id) === "84" ? "Explore Axel Hotel Berlin, an adults-only hotel in Schöneberg. Find its location, practical details for your stay and booking information." : isFrench
    ? `${place.name} à ${cityName} : horaires, ambiance, localisation et contexte queer pratique.`
    : searchCopy?.description ||
      descriptionPlainText(place?.description) ||
      `${place.name} in ${cityName}: opening hours, vibe, location, and trusted queer nightlife context.`);
  const description = shortSearchDescription(rawDescription);
  const quality = evaluateVenueSeoQuality(place);

  return {
    title: { absolute: title },
    description,
    alternates: localizedAlternates(canonicalPath, locale),
    robots: hotel || (quality.indexable && coreConfig.seoIndexable !== false)
      ? { index: true, follow: true }
      : { index: false, follow: true },
    openGraph: {
      title,
      description,
      url: localizedOpenGraphUrl(canonicalPath, locale),
      locale: openGraphLocale(locale),
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function CityVenueDetailPage({ params }) {
  const locale = normalizeLocale((await headers()).get("x-qa-locale"));
  const t = (key, fallback) => getMessage(locale, key, fallback);
  const resolved = await params;
  const { city, place, coreConfig } = await findVenueByParams(resolved?.city, resolved?.slug);

  if (!coreConfig) {
    notFound();
  }

  if (!place) {
    const sourcePath = normalizeLifecyclePath(`/${resolved?.city}/venues/${resolved?.slug}`);
    const lifecycle = await getEntityLifecycle(sourcePath);
    if (lifecycle?.lifecycleStatus === "redirected") permanentRedirect(localePath(lifecycle.destinationPath, locale));
    notFound();
  }

  const cityName = cityNameFromConfig(coreConfig, city);
  const bookingHref = getBookingAffiliateLink(place);
  const canonicalPath = buildVenuePath(city, place);
  const localizedCanonicalPath = localePath(canonicalPath, locale);
  const canonicalSlug = canonicalPath.split("/").filter(Boolean).at(-1) || "";
  if (canonicalSlug !== String(resolved?.slug || "").trim()) {
    permanentRedirect(localizedCanonicalPath);
  }
  const canonicalUrl = toAbsoluteUrl(localizedCanonicalPath);
  const localizedPlace = localizeVenueEditorial({ ...place, city }, locale);
  const placeJsonLd = buildPlaceJsonLd({ place: localizedPlace, city, cityName, canonicalUrl });
  const breadcrumbJsonLd = buildVenueDetailBreadcrumbJsonLd({
    city,
    cityName,
    place,
    canonicalUrl,
    locale,
  });
  const webPageJsonLd = buildVenueDetailWebPageJsonLd({
    cityName,
    canonicalUrl,
    placeJsonLdId: placeJsonLd["@id"],
  });

  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_90%_0%,#302043_0%,transparent_45%),linear-gradient(160deg,#131626,#0d0e18_70%)] px-5 text-white sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(placeJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(webPageJsonLd) }} />
      <VenueDetailPage place={localizedPlace} city={city} cityName={cityName} locale={locale} bookingHref={bookingHref} t={t} />
    </main>
  );
}
