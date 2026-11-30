import FormattedDescription from "@/components/ui/FormattedDescription";
import { descriptionPlainText } from "@/lib/descriptionFormat";
import VenueGallery from "@/components/ambassador/VenueGallery";
import LegacyVibe from "@/components/ui/LegacyVibe";
import { serializeJsonLd } from "@/lib/jsonLd";
import AmbassadorLink from "@/components/ambassador/AmbassadorLink";
import Link from "next/link";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { headers } from "next/headers";
import { getCityRegistryEntry } from "@/lib/server/cityRegistry";
import { getEntityLifecycle, normalizeLifecyclePath } from "@/lib/server/entityLifecycle";
import { fetchPlacesForAtlas } from "@/lib/placesDataApi";
import { cityNameFromConfig, normalizeCityKey } from "@/features/city/checkinFeature";
import { cityPath } from "@/lib/cityRouting";
import {
  buildEntitySlug,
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
import VenuePracticalIntel from "@/components/city/VenuePracticalIntel";
import HotelKnowBeforeYouGo from "@/components/city/HotelKnowBeforeYouGo";
import CityPanelButton from "@/components/city/CityPanelButton";
import OfficialExternalLink from "@/components/ui/OfficialExternalLink";
import { ArrowLeft, MapPin } from "lucide-react";
import { getMessage } from "@/lib/i18n/messages";
import { getBookingAffiliateLink } from "@/lib/bookingAffiliate";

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
  const { data: allPlaces } = await fetchPlacesForAtlas({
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

function buildVenueDiscoverLinks({ city, cityName, placeType }) {
  const normalizedType = String(placeType || "").toLowerCase();
  const byType = {
    club: "queer-clubs",
    bar: "queer-bars",
    cafe: "queer-cafes",
    hotel: "queer-hotels",
    sauna: "gay-sauna-guide",
    cruise_club: "underground-queer-nightlife",
    cruising_area: "queer-safe-areas",
    store: "queer-stores",
  };
  const primaryKey = byType[normalizedType] || "queer-bars";
  const topicHub = normalizedType === "hotel" ? "/topics/hotels" : ["cafe", "store"].includes(normalizedType) ? "/topics/cafes" : "/topics/nightlife";

  return [
    {
      href: `/${city}/discover/${primaryKey}`,
      label: `Best Matching Route in ${cityName}`,
    },
    {
      href: `/${city}/discover/safest-queer-bars`,
      label: `Safer Queer Bars in ${cityName}`,
    },
    {
      href: `/${city}/discover/events-tonight`,
      label: `LGBTQ Events Tonight in ${cityName}`,
    },
    {
      href: topicHub,
      label: normalizedType === "hotel" ? "Explore gay hotels and queer accommodation by city" : "Compare This Topic Across Cities",
    },
  ];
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

function buildVenueDetailBreadcrumbJsonLd({ city, cityName, place, canonicalUrl }) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: toAbsoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: "Cities", item: toAbsoluteUrl("/cities") },
      { "@type": "ListItem", position: 3, name: cityName, item: toAbsoluteUrl(`/${city}`) },
      { "@type": "ListItem", position: 4, name: "Venues", item: toAbsoluteUrl(`/${city}`) },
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
  const isFrench = locale === "fr";
  const hotel = isPublishedHotel(place);
  const hotelLocation = place.name.toLowerCase().includes(cityName.toLowerCase()) ? "" : ` · ${cityName}`;
  const title = hotel ? `${place.name}${hotelLocation} | Queer Atlas Hotel Guide` : searchCopy?.title || (isFrench
    ? `${place.name} à ${cityName} | Guide des lieux Queer Atlas`
    : `${place.name} (${cityName}) | Queer Atlas Venue Guide`);
  const description = hotel && !isFrench && String(place.id) === "84" ? "Explore Axel Hotel Berlin, an adults-only hotel in Schöneberg. Find its location, practical details for your stay and booking information." : isFrench
    ? `${place.name} à ${cityName} : horaires, ambiance, localisation et contexte queer pratique.`
    : searchCopy?.description ||
      descriptionPlainText(place?.description) ||
      `${place.name} in ${cityName}: opening hours, vibe, location, and trusted queer nightlife context.`;
  const quality = evaluateVenueSeoQuality(place);

  return {
    title: hotel || searchCopy ? { absolute: title } : title,
    description,
    alternates: localizedAlternates(canonicalPath, locale),
    robots: hotel || (!isFrench && quality.indexable && coreConfig.seoIndexable !== false)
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
  const searchCopy = getEntitySearchCopy({ kind: "venue", city, cityName, entity: place });
  const canonicalPath = buildVenuePath(city, place);
  const localizedCanonicalPath = localePath(canonicalPath, locale);
  const canonicalSlug = canonicalPath.split("/").filter(Boolean).at(-1) || "";
  if (canonicalSlug !== String(resolved?.slug || "").trim()) {
    permanentRedirect(localizedCanonicalPath);
  }
  const canonicalUrl = toAbsoluteUrl(localizedCanonicalPath);
  const placeJsonLd = buildPlaceJsonLd({ place, city, cityName, canonicalUrl });
  const breadcrumbJsonLd = buildVenueDetailBreadcrumbJsonLd({
    city,
    cityName,
    place,
    canonicalUrl,
  });
  const webPageJsonLd = buildVenueDetailWebPageJsonLd({
    cityName,
    canonicalUrl,
    placeJsonLdId: placeJsonLd["@id"],
  });
  const fallbackSlug = buildEntitySlug(place.name, place.id);
  const discoverLinks = buildVenueDiscoverLinks({
    city,
    cityName,
    placeType: place?.type,
  });

  return (
    <main className="min-h-screen bg-[#050505] px-3.5 py-4 text-white sm:px-6 sm:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(placeJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(webPageJsonLd) }}
      />
      <div className="mx-auto max-w-4xl space-y-3.5 sm:space-y-6">
        <nav className="sticky top-2 z-40 -mx-0.5 flex min-h-12 items-center justify-between gap-2 rounded-2xl border border-white/14 bg-[#090a0ee8] px-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.32)] backdrop-blur-xl sm:static sm:hidden">
          <Link href={cityPath(city)} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-sm font-semibold text-white/88">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {cityName}
          </Link>
          <CityPanelButton city={city} entityKind="place" entityId={String(place.id)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-cyan-200/24 bg-cyan-200/10 px-3 text-xs font-semibold text-cyan-50">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            City panel
          </CityPanelButton>
        </nav>
        <header className="rounded-[22px] border border-white/12 bg-white/[0.03] p-4 sm:rounded-[28px] sm:p-6">
          <p className="text-[11px] uppercase tracking-[0.16em] text-cyan-100/78">Venue Detail</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.02em]">{place.name}</h1>
          <AmbassadorLink kind="venue" entity={{ id: place.id, city, name: place.name, type: place.type, ambassador_protected: place.ambassador_protected, seo_indexable: place.seo_indexable, seo_quality_status: place.seo_quality_status }} />
          <CityPanelButton
            city={city}
            entityKind="place"
            entityId={String(place.id)}
            className="group relative mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl border border-cyan-100/55 bg-[linear-gradient(105deg,rgba(8,145,178,0.34),rgba(124,58,237,0.34),rgba(219,39,119,0.28))] px-5 py-3 text-sm font-bold text-white shadow-[0_12px_34px_rgba(34,211,238,0.16)] transition duration-300 hover:-translate-y-0.5 hover:border-cyan-50/80 hover:shadow-[0_16px_42px_rgba(34,211,238,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090909] sm:w-auto"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-pulse bg-[radial-gradient(circle_at_22%_50%,rgba(103,232,249,0.28),transparent_44%)] motion-reduce:animate-none"
            />
            <MapPin className="relative h-4 w-4 shrink-0 text-cyan-100" aria-hidden="true" />
            <span className="relative">Open {place.name} in the {cityName} city guide</span>
            <span className="relative text-cyan-100 transition-transform group-hover:translate-x-0.5" aria-hidden="true">→</span>
          </CityPanelButton>
          <CityPanelButton
            city={city}
            entityKind="place"
            entityId={String(place.id)}
            review
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl border border-fuchsia-100/30 bg-fuchsia-200/10 px-4 text-xs font-semibold text-fuchsia-50 transition hover:border-fuchsia-100/55 hover:bg-fuchsia-200/[0.16]"
          >
            Reviews ({Number(place?.reviewCount || 0)})
          </CityPanelButton>
          <p className="mt-2 hidden text-sm text-white/70 sm:block">
            {searchCopy?.description || `${cityName} venue intelligence with route context, hours, and trusted local signal.`}
          </p>
          <VenueGallery venue={place} />
          <LegacyVibe value={place.vibe} />
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/65">
            <span className="rounded-full border border-white/14 bg-white/6 px-3 py-1">
              Type: {String(place?.type || "place")}
            </span>
            <span className="rounded-full border border-white/14 bg-white/6 px-3 py-1">
              Rating: {Number.isFinite(Number(place?.avgRating)) ? Number(place.avgRating).toFixed(1) : "-"}
            </span>
            <span className="rounded-full border border-white/14 bg-white/6 px-3 py-1">
              Reviews: {Number(place?.reviewCount || 0)}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:hidden">
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(String(place?.location || `${place.name}, ${cityName}`))}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-cyan-200/28 bg-cyan-200/12 px-3 text-sm font-semibold text-cyan-50"
            >
              Directions
            </a>
            {place?.link ? (
              <OfficialExternalLink href={String(place.link)} kind="venue" className="min-h-12" />
            ) : (
              <CityPanelButton city={city} entityKind="place" entityId={String(place.id)} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-fuchsia-200/24 bg-fuchsia-200/10 px-3 text-sm font-semibold text-fuchsia-50">
                Open panel
              </CityPanelButton>
            )}
          </div>
        </header>

        <section className="rounded-[20px] border border-white/12 bg-white/[0.03] p-4 sm:rounded-[24px] sm:p-6">
          <h2 className="text-lg font-semibold">About this venue</h2>
          <FormattedDescription className="mt-2 text-sm leading-6 text-white/82 sm:mt-3 sm:leading-7" value={place.description?.trim() || `${place.name} is part of ${cityName}'s live queer nightlife network.`} />
        </section>

        <section className="rounded-[20px] border border-white/12 bg-white/[0.03] p-4 sm:rounded-[24px] sm:p-6">
          <h2 className="text-lg font-semibold">Practical details</h2>
          <div className="mt-3 space-y-2 text-sm text-white/82">
            <p>
              <span className="text-white/55">Address:</span> {String(place?.location || cityName)}
            </p>
            <p>
              <span className="text-white/55">Hours:</span>{" "}
              {String(place?.hours || "").trim() || "Hours vary by night; verify before going."}
            </p>
            <p className="hidden sm:block">
              <span className="text-white/55">Canonical:</span>{" "}
              <a href={canonicalUrl} className="text-cyan-100 underline decoration-cyan-200/45 underline-offset-2">
                {canonicalUrl}
              </a>
            </p>
          </div>
          {place?.link ? (
            <OfficialExternalLink
              href={String(place.link)}
              kind="venue"
              className="mt-4 hidden sm:mt-6 sm:flex sm:max-w-sm"
            />
          ) : null}
        </section>

        {bookingHref ? (
          <section className="rounded-[20px] border border-[#e7c67f]/24 bg-[#e7c67f]/[0.07] p-4 sm:rounded-[24px] sm:p-6" aria-label={t("city.bookingOptions", "Booking options")}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f2d997]/80">{t("city.bookThisStay", "Book this stay")}</p>
            <p className="mt-1 text-sm leading-6 text-white/76">{t("city.bookingAvailabilityHint", "Check current prices and availability on Booking.com.")}</p>
            <a href={bookingHref} target="_blank" rel="sponsored noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-[#e7c67f] px-4 text-sm font-semibold text-[#211b33] transition hover:bg-[#f2d997] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e7c67f]/70">
              {t("city.checkAvailabilityOnBooking", "Check availability on Booking.com")} <span className="ml-2" aria-hidden="true">↗</span>
            </a>
            <p className="mt-2 text-[11px] leading-4 text-white/58">{t("city.bookingAffiliateDisclosure", "Via Booking.com · Queer Atlas may earn a commission at no extra cost to you.")}</p>
          </section>
        ) : null}

        {String(place?.type || "").toLowerCase() === "hotel" ? (
          <HotelKnowBeforeYouGo place={place} t={t} className="rounded-[20px] border border-white/12 bg-white/[0.03] p-4 sm:rounded-[24px] sm:p-6" />
        ) : (
          <VenuePracticalIntel place={place} />
        )}

        <section className="rounded-[20px] border border-cyan-200/18 bg-[linear-gradient(145deg,rgba(34,211,238,0.08),rgba(10,10,10,0.94))] p-4 sm:rounded-[24px] sm:p-6">
          <h2 className="text-lg font-semibold text-cyan-50">Related planning routes</h2>
          <p className="mt-2 hidden text-sm leading-7 text-cyan-50/84 sm:block">
            Keep decisions fast with route-based fallbacks built for same-night shifts, safer pivots, and better venue sequencing.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {discoverLinks.map((entry) => (
              <Link
                key={entry.href}
                href={entry.href}
                className="rounded-full border border-cyan-200/28 bg-cyan-200/12 px-3 py-1 text-xs text-cyan-50 transition hover:border-cyan-100/45"
              >
                {entry.label}
              </Link>
            ))}
          </div>
        </section>

        <nav className="flex flex-wrap gap-2">
          <Link
            href={cityPath(city)}
            className="rounded-full border border-white/16 bg-white/[0.04] px-4 py-2 text-xs uppercase tracking-[0.12em] text-white/84"
          >
            Back to {cityName}
          </Link>
          <CityPanelButton
            city={city}
            entityKind="place"
            entityId={String(place.id)}
            className="rounded-full border border-cyan-200/26 bg-cyan-200/12 px-4 py-2 text-xs uppercase tracking-[0.12em] text-cyan-100"
          >
            Open in city panel
          </CityPanelButton>
          <span className="hidden rounded-full border border-white/12 bg-black/35 px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-white/52 sm:inline-flex">
            slug: {fallbackSlug}
          </span>
        </nav>
      </div>
    </main>
  );
}
