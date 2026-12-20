import { entityLocaleCopy } from "@/lib/seo/localeListingCopy";
import FormattedDescription from "@/components/ui/FormattedDescription";
import { descriptionPlainText } from "@/lib/descriptionFormat";
import LegacyVibe from "@/components/ui/LegacyVibe";
import { serializeJsonLd } from "@/lib/jsonLd";
import AmbassadorLink from "@/components/ambassador/AmbassadorLink";
import Link from "next/link";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { headers } from "next/headers";
import { eventDateLabel, shortSearchDescription } from "@/lib/seo/intentLinks";
import { intentUiCopy } from "@/lib/seo/intentUiCopy";
import { getCityRegistryEntry } from "@/lib/server/cityRegistry";
import { getEntityLifecycle, normalizeLifecyclePath } from "@/lib/server/entityLifecycle";
import { supabase } from "@/lib/supabase";
import EventVenueLink from "@/components/city/EventVenueLink";
import { mergeSeedEventsAsync } from "@/lib/seedMerge";
import { cityNameFromConfig, normalizeCityKey } from "@/features/city/checkinFeature";
import { cityPath } from "@/lib/cityRouting";
import { isEventExpired, normalizeEventRange } from "@/features/city/eventRailFeature";
import { eventStatusLabel, eventStatusSchemaUrl } from "@/features/events/eventStatus";
import {
  buildEntitySlug,
  buildEventPath,
  eventMatchesSlug,
  normalizeCitySlug,
  parseEntitySlug,
} from "@/lib/seo/entitySlug";
import { QA_ORGANIZATION_ID, QA_WEBSITE_ID } from "@/lib/seo/entityAuthority";
import { normalizeLocale } from "@/lib/i18n/locales";
import { localePath, localizedAlternates, localizedOpenGraphUrl, openGraphLocale } from "@/lib/seo/localizedSeo";
import { evaluateEventSeoQuality } from "@/lib/seo/entityIndexing";
import { getEntitySearchCopy } from "@/lib/seo/entitySearchCopy";
import EntityPracticalIntel from "@/components/city/EntityPracticalIntel";
import CityPanelButton from "@/components/city/CityPanelButton";
import OfficialExternalLink from "@/components/ui/OfficialExternalLink";
import { ArrowLeft, MapPin } from "lucide-react";

export const revalidate = 300;

function toAbsoluteUrl(path = "") {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "https://www.queeratlas.app";
  return `${String(baseUrl).replace(/\/+$/, "")}${path}`;
}

function normalizeTags(value) {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry || "").trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
  return [];
}

function eventNameKey(value = "") {
  return String(value || "")
    .trim()
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pickUpcomingReplacementEvent(event, cityEvents, todayIso) {
  const nameKey = eventNameKey(event?.name);
  if (!nameKey) return null;

  return cityEvents
    .filter((candidate) => String(candidate?.id || "") !== String(event?.id || ""))
    .filter((candidate) => eventNameKey(candidate?.name) === nameKey)
    .filter((candidate) => !isEventExpired(candidate, todayIso))
    .sort((left, right) => {
      const leftStart = String(normalizeEventRange(left).startDate || "");
      const rightStart = String(normalizeEventRange(right).startDate || "");
      return leftStart.localeCompare(rightStart);
    })[0] || null;
}

async function findUpcomingReplacementEvent({ city, event, todayIso }) {
  try {
    const { data, error } = await supabase.from("events").select("*").eq("city", city);
    if (error) return null;
    const cityEvents = (await mergeSeedEventsAsync(Array.isArray(data) ? data : []))
      .map((row) => normalizeEventRange(row || {}))
      .filter((row) => normalizeCityKey(String(row?.city || "")) === city);
    return pickUpcomingReplacementEvent(event, cityEvents, todayIso);
  } catch {
    return null;
  }
}

function buildEventDiscoverLinks({ city, cityName, vibeTags = [] }) {
  const hasElectronicSignal = vibeTags.some((tag) =>
    ["techno", "electronic", "underground", "industrial"].includes(String(tag || "").toLowerCase())
  );
  const nightlifeKey = hasElectronicSignal ? "queer-techno-clubs" : "queer-clubs";

  return [
    {
      href: `/${city}/discover/events-tonight`,
      label: `LGBTQ Events Tonight in ${cityName}`,
    },
    {
      href: `/${city}/discover/queer-events-this-week`,
      label: `Queer Events This Week in ${cityName}`,
    },
    {
      href: `/${city}/discover/${nightlifeKey}`,
      label: `Best Follow-up Nightlife Route in ${cityName}`,
    },
    {
      href: "/topics/events",
      label: "Compare Events Across Cities",
    },
  ];
}

const findEventByParams = cache(async (cityParam = "", slugParam = "") => {
  const city = normalizeCitySlug(cityParam);
  const slug = String(slugParam || "").trim();
  if (!city || !slug) return { city, event: null, coreConfig: null };

  const coreConfig = await getCityRegistryEntry(city);
  if (!coreConfig) return { city, event: null, coreConfig: null };

  const parsed = parseEntitySlug(slug);
  const isDatabaseId = Boolean(parsed.id && !parsed.id.startsWith("seed-"));
  let dbEvents = [];
  try {
    let query = supabase.from("events").select("*").eq("city", city);
    if (isDatabaseId) query = query.eq("id", parsed.id).limit(1);
    const { data } = await query;
    dbEvents = Array.isArray(data) ? data : [];
  } catch {
    dbEvents = [];
  }

  const merged = isDatabaseId ? dbEvents : await mergeSeedEventsAsync(dbEvents);
  const cityEvents = merged
    .map((row) => normalizeEventRange(row || {}))
    .filter((row) => normalizeCityKey(String(row?.city || "")) === city);

  const byId = parsed.id
    ? cityEvents.find((row) => String(row?.id || "") === parsed.id) || null
    : null;
  const bySlug = cityEvents.find((row) => eventMatchesSlug(row, slug)) || null;
  const event = byId || bySlug;

  return { city, event, coreConfig };
});

function buildEventJsonLd({ event, city, cityName, canonicalUrl }) {
  const normalizedEvent = normalizeEventRange(event);
  const maybeLat = Number(event?.lat);
  const maybeLng = Number(event?.lng);
  const hasGeo = Number.isFinite(maybeLat) && Number.isFinite(maybeLng);

  const payload = {
    "@context": "https://schema.org",
    "@type": "Event",
    "@id": `${canonicalUrl}#event`,
    name: String(event?.name || ""),
    description:
      descriptionPlainText(event?.description) ||
      `${String(event?.name || "Event")} in ${cityName}.`,
    startDate: String(normalizedEvent.startDate || ""),
    endDate: String(normalizedEvent.endDate || normalizedEvent.startDate || ""),
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: eventStatusSchemaUrl(normalizedEvent),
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
    location: {
      "@type": "Place",
      name: String(event?.location || cityName),
      address: String(event?.location || cityName),
    },
  };

  if (event?.link) {
    payload.sameAs = [String(event.link)];
  }

  if (hasGeo) {
    payload.location.geo = {
      "@type": "GeoCoordinates",
      latitude: maybeLat,
      longitude: maybeLng,
    };
  }

  return payload;
}

function buildEventDetailBreadcrumbJsonLd({ city, cityName, event, canonicalUrl, locale }) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: toAbsoluteUrl(localePath("/", locale)) },
      { "@type": "ListItem", position: 2, name: "Cities", item: toAbsoluteUrl(localePath("/cities", locale)) },
      { "@type": "ListItem", position: 3, name: cityName, item: toAbsoluteUrl(localePath(cityPath(city), locale)) },
      { "@type": "ListItem", position: 4, name: "Events", item: toAbsoluteUrl("/events") },
      { "@type": "ListItem", position: 5, name: String(event?.name || "Event"), item: canonicalUrl },
    ],
  };
}

function buildEventDetailWebPageJsonLd({ cityName, canonicalUrl, eventJsonLdId }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: `Event detail: ${cityName}`,
    isPartOf: {
      "@id": QA_WEBSITE_ID,
    },
    publisher: {
      "@id": QA_ORGANIZATION_ID,
    },
    mainEntity: {
      "@id": eventJsonLdId,
    },
  };
}

export async function generateMetadata({ params }) {
  const locale = normalizeLocale((await headers()).get("x-qa-locale"));
  const resolved = await params;
  const { city, event, coreConfig } = await findEventByParams(
    resolved?.city,
    resolved?.slug
  );

  if (!event || !coreConfig) {
    return {
      title: "Event Not Found | Queer Atlas",
      robots: { index: false, follow: false },
    };
  }

  const cityName = cityNameFromConfig(coreConfig, city);
  const canonicalPath = buildEventPath(city, event);
  const normalizedEvent = normalizeEventRange(event);
  const searchCopy = getEntitySearchCopy({ kind: "event", city, cityName, entity: normalizedEvent });
  const isFrench = locale === "fr";
  const translated = entityLocaleCopy(locale, event.name, cityName, "event", String(normalizedEvent.startDate || ""), event);
  const title = translated?.title || searchCopy?.title || (isFrench
    ? `${event.name} à ${cityName} | Guide des événements Queer Atlas`
    : `${event.name} (${cityName}) | Queer Atlas Event Guide`);
  const rawDescription = translated?.description || (isFrench
    ? `${event.name} à ${cityName} : date, lieu, ambiance et contexte queer pratique.`
    : searchCopy?.description ||
      descriptionPlainText(event?.description) ||
      `${event.name} in ${cityName}: date, location, vibe and safer queer nightlife context.`);
  const description = shortSearchDescription(rawDescription);
  const quality = evaluateEventSeoQuality(event);

  return {
    title: { absolute: title },
    description,
    alternates: localizedAlternates(canonicalPath, locale),
    robots: quality.indexable && coreConfig.seoIndexable !== false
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
    other: {
      "event:start_date": String(normalizedEvent.startDate || ""),
      "event:end_date": String(normalizedEvent.endDate || normalizedEvent.startDate || ""),
    },
  };
}

export default async function CityEventDetailPage({ params }) {
  const locale = normalizeLocale((await headers()).get("x-qa-locale"));
  const ui = intentUiCopy(locale);
  const resolved = await params;
  const { city, event, coreConfig } = await findEventByParams(
    resolved?.city,
    resolved?.slug
  );

  if (!event || !coreConfig) {
    if (coreConfig) {
      const sourcePath = normalizeLifecyclePath(`/${resolved?.city}/events/${resolved?.slug}`);
      const lifecycle = await getEntityLifecycle(sourcePath);
      if (lifecycle?.lifecycleStatus === "redirected") permanentRedirect(localePath(lifecycle.destinationPath, locale));
    }
    notFound();
  }

  const cityName = cityNameFromConfig(coreConfig, city);
  const normalizedEvent = normalizeEventRange(event);
  const canonicalPath = buildEventPath(city, event);
  const localizedCanonicalPath = localePath(canonicalPath, locale);
  const todayIso = new Date().toISOString().slice(0, 10);
  if (isEventExpired(normalizedEvent, todayIso)) {
    const replacement = await findUpcomingReplacementEvent({ city, event, todayIso });
    const destination = replacement
      ? buildEventPath(city, replacement)
      : `/${city}/events`;
    permanentRedirect(localePath(destination, locale));
  }
  const canonicalSlug = canonicalPath.split("/").filter(Boolean).at(-1) || "";
  if (canonicalSlug !== String(resolved?.slug || "").trim()) {
    permanentRedirect(localizedCanonicalPath);
  }
  const canonicalUrl = toAbsoluteUrl(localizedCanonicalPath);
  const eventJsonLd = buildEventJsonLd({ event, city, cityName, canonicalUrl });
  const breadcrumbJsonLd = buildEventDetailBreadcrumbJsonLd({
    city,
    cityName,
    event,
    canonicalUrl,
    locale,
  });
  const webPageJsonLd = buildEventDetailWebPageJsonLd({
    cityName,
    canonicalUrl,
    eventJsonLdId: eventJsonLd["@id"],
  });
  const vibeTags = normalizeTags(event?.vibe_tags).slice(0, 6);
  const fallbackSlug = buildEntitySlug(event.name, event.id);
  const discoverLinks = buildEventDiscoverLinks({ city, cityName, vibeTags });
  return (
    <main className="min-h-screen bg-[#050505] px-4 py-8 text-white sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(eventJsonLd) }}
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
        <nav className="sticky top-2 z-40 flex min-h-12 items-center justify-between gap-2 rounded-2xl border border-white/14 bg-[#090a0ee8] px-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.32)] backdrop-blur-xl sm:static sm:hidden">
          <Link href={localePath(cityPath(city), locale)} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-sm font-semibold text-white/88">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {cityName}
          </Link>
          <LegacyVibe value={event.vibe} displayedTags={vibeTags} />
          <CityPanelButton city={city} entityKind="event" entityId={String(event.id)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-fuchsia-200/24 bg-fuchsia-200/10 px-3 text-xs font-semibold text-fuchsia-50">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            City panel
          </CityPanelButton>
        </nav>
        <header className="rounded-[28px] border border-white/12 bg-white/[0.03] p-6">
          <p className="text-[11px] uppercase tracking-[0.16em] text-fuchsia-100/78">
            {ui.event}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.02em]">
            {event.name}
          </h1>
          <AmbassadorLink kind="event" entity={{ id: event.id, city, name: event.name, ambassador_venue_id: event.ambassador_venue_id, ambassador_protected: event.ambassador_protected, seo_indexable: event.seo_indexable, seo_quality_status: event.seo_quality_status }} />
          <EventVenueLink event={{ id: event.id, ambassador_venue_id: event.ambassador_venue_id, venue_link_disabled: event.venue_link_disabled }} />
          <p className="mt-2 text-sm text-white/70">
            {[eventDateLabel(normalizedEvent, locale), event.location || cityName].filter(Boolean).join(" · ") || ui.programme}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/65">
            {normalizedEvent.eventStatus !== "scheduled" ? (
              <span className="rounded-full border border-amber-200/22 bg-amber-200/9 px-3 py-1 text-amber-100">
                {eventStatusLabel(normalizedEvent)}
              </span>
            ) : null}
            <span className="rounded-full border border-white/14 bg-white/6 px-3 py-1">
              Start: {normalizedEvent.startDate || "TBA"}
            </span>
            <span className="rounded-full border border-white/14 bg-white/6 px-3 py-1">
              End: {normalizedEvent.endDate || normalizedEvent.startDate || "TBA"}
            </span>

          </div>
          <CityPanelButton
            city={city}
            entityKind="event"
            entityId={String(event.id)}
            className="qa-event-panel-cta mt-5 flex w-full items-center justify-center rounded-2xl px-5 py-4 text-center text-sm font-black uppercase tracking-[0.16em] text-white sm:text-base"
          >
            Open in city panel
          </CityPanelButton>
        </header>

        <section className="rounded-[24px] border border-white/12 bg-white/[0.03] p-6">
          <h2 className="text-lg font-semibold">{ui.eventAbout}</h2>
          <FormattedDescription className="mt-3 text-sm leading-7 text-white/82" value={event.description?.trim() || `${event.name} is part of ${cityName}'s live queer event network.`} />
          {vibeTags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {vibeTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-fuchsia-200/22 bg-fuchsia-200/12 px-3 py-1 text-xs uppercase tracking-[0.1em] text-fuchsia-100"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </section>

        <section className="rounded-[24px] border border-white/12 bg-white/[0.03] p-6">
          <h2 className="text-lg font-semibold">Practical details</h2>
          <div className="mt-3 space-y-2 text-sm text-white/82">
            <p>
              <span className="text-white/55">Address:</span>{" "}
              {String(event?.location || cityName)}
            </p>
            {event?.hours ? (
              <p>
                <span className="text-white/55">Opening hours:</span>{" "}
                {String(event.hours)}
              </p>
            ) : null}
            <p>
              <span className="text-white/55">Canonical:</span>{" "}
              <a
                href={canonicalUrl}
                className="text-cyan-100 underline decoration-cyan-200/45 underline-offset-2"
              >
                {canonicalUrl}
              </a>
            </p>
          </div>
          {event?.link ? (
            <OfficialExternalLink
              href={String(event.link)}
              kind="event"
              className="mt-6 sm:max-w-sm"
            />
          ) : null}
        </section>

        <EntityPracticalIntel entity={event} kind="event" compact={false} />

        <section className="rounded-[24px] border border-cyan-200/18 bg-[linear-gradient(145deg,rgba(34,211,238,0.08),rgba(10,10,10,0.94))] p-6">
          <h2 className="text-lg font-semibold text-cyan-50">Plan your next move</h2>
          <p className="mt-2 text-sm leading-7 text-cyan-50/84">
            Use related city routes to keep momentum if plans shift, queues grow, or you want a stronger post-event sequence.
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
            href={localePath(cityPath(city), locale)}
            className="rounded-full border border-white/16 bg-white/[0.04] px-4 py-2 text-xs uppercase tracking-[0.12em] text-white/84"
          >
            Back to {cityName}
          </Link>
          <CityPanelButton
            city={city}
            entityKind="event"
            entityId={String(event.id)}
            className="rounded-full border border-fuchsia-200/26 bg-fuchsia-200/12 px-4 py-2 text-xs uppercase tracking-[0.12em] text-fuchsia-100"
          >
            Open in city panel
          </CityPanelButton>
          <span className="rounded-full border border-white/12 bg-black/35 px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-white/52">
            slug: {fallbackSlug}
          </span>
        </nav>
      </div>
    </main>
  );
}
