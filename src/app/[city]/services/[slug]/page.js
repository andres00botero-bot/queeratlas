import { entityLocaleCopy } from "@/lib/seo/localeListingCopy";
import FormattedDescription from "@/components/ui/FormattedDescription";
import { serializeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { headers } from "next/headers";
import { shortSearchDescription } from "@/lib/seo/intentLinks";
import { intentUiCopy } from "@/lib/seo/intentUiCopy";
import { descriptionPlainText } from "@/lib/descriptionFormat";
import EntityPracticalIntel from "@/components/city/EntityPracticalIntel";
import CityPanelButton from "@/components/city/CityPanelButton";
import OfficialExternalLink from "@/components/ui/OfficialExternalLink";
import { getCityRegistryEntry } from "@/lib/server/cityRegistry";
import { getEntityLifecycle, normalizeLifecyclePath } from "@/lib/server/entityLifecycle";
import { cityNameFromConfig } from "@/features/city/checkinFeature";
import { cityPath } from "@/lib/cityRouting";
import { QA_ORGANIZATION_ID, QA_WEBSITE_ID } from "@/lib/seo/entityAuthority";
import { normalizeLocale } from "@/lib/i18n/locales";
import { localePath, localizedAlternates, localizedOpenGraphUrl, openGraphLocale } from "@/lib/seo/localizedSeo";
import { evaluateServiceSeoQuality } from "@/lib/seo/entityIndexing";
import { supabase } from "@/lib/supabase";
import {
  buildServicePath,
  normalizeCitySlug,
  parseEntitySlug,
  serviceMatchesSlug,
} from "@/lib/seo/entitySlug";

export const revalidate = 300;

function toAbsoluteUrl(path = "") {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || "https://www.queeratlas.app";
  return `${String(baseUrl).replace(/\/+$/, "")}${path}`;
}

const findServiceByParams = cache(async (cityParam = "", slugParam = "") => {
  const city = normalizeCitySlug(cityParam);
  const slug = String(slugParam || "").trim();
  const coreConfig = await getCityRegistryEntry(city);
  if (!city || !slug || !coreConfig) return { city, service: null, coreConfig };

  const parsed = parseEntitySlug(slug);
  let rows = [];
  try {
    let query = supabase.from("services").select("*").eq("city", city);
    if (parsed.id) query = query.eq("id", parsed.id).limit(1);
    const { data } = await query;
    rows = Array.isArray(data) ? data : [];
  } catch {
    rows = [];
  }

  const service = rows.find(
    (row) => normalizeCitySlug(row?.city) === city && serviceMatchesSlug(row, slug),
  ) || null;
  return { city, service, coreConfig };
});

export async function generateMetadata({ params }) {
  const locale = normalizeLocale((await headers()).get("x-qa-locale"));
  const resolved = await params;
  const { city, service, coreConfig } = await findServiceByParams(resolved?.city, resolved?.slug);

  if (!service || !coreConfig) {
    return {
      title: "Service Not Found | Queer Atlas",
      robots: { index: false, follow: false },
    };
  }

  const cityName = cityNameFromConfig(coreConfig, city);
  const canonicalPath = buildServicePath(city, service);
  const isFrench = locale === "fr";
  const translated = entityLocaleCopy(locale, service.name, cityName, "service", "", service);
  const title = translated?.title || (isFrench
    ? `${service.name} à ${cityName} | Guide des services Queer Atlas`
    : `${service.name} (${cityName}) | Queer Atlas Service Guide`);
  const rawDescription = translated?.description || (isFrench
    ? `${service.name} à ${cityName} : informations pratiques et contexte local.`
    : String(service?.description || "").trim() ||
      `${service.name} in ${cityName}: practical information and local context.`);
  const description = shortSearchDescription(descriptionPlainText(rawDescription));
  const quality = evaluateServiceSeoQuality(service);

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
  };
}

export default async function CityServiceDetailPage({ params }) {
  const locale = normalizeLocale((await headers()).get("x-qa-locale"));
  const ui = intentUiCopy(locale);
  const resolved = await params;
  const { city, service, coreConfig } = await findServiceByParams(resolved?.city, resolved?.slug);
  if (!coreConfig) notFound();
  if (!service) {
    const sourcePath = normalizeLifecyclePath(`/${resolved?.city}/services/${resolved?.slug}`);
    const lifecycle = await getEntityLifecycle(sourcePath);
    if (lifecycle?.lifecycleStatus === "redirected") permanentRedirect(localePath(lifecycle.destinationPath, locale));
    notFound();
  }

  const cityName = cityNameFromConfig(coreConfig, city);
  const canonicalPath = buildServicePath(city, service);
  const localizedCanonicalPath = localePath(canonicalPath, locale);
  const canonicalSlug = canonicalPath.split("/").filter(Boolean).at(-1) || "";
  if (canonicalSlug !== String(resolved?.slug || "").trim()) {
    permanentRedirect(localizedCanonicalPath);
  }
  const canonicalUrl = toAbsoluteUrl(localizedCanonicalPath);
  const officialUrl = String(service?.booking_link || service?.link || "").trim();
  const serviceJsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${canonicalUrl}#service`,
    name: String(service.name || ""),
    description: String(service.description || ""),
    url: canonicalUrl,
    areaServed: {
      "@type": "City",
      name: cityName,
    },
    provider: {
      "@type": "Organization",
      name: String(service.provider_name || service.name || ""),
    },
    isPartOf: { "@id": QA_WEBSITE_ID },
    publisher: { "@id": QA_ORGANIZATION_ID },
    ...(officialUrl ? { sameAs: [officialUrl] } : {}),
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: toAbsoluteUrl(localePath("/", locale)) },
      { "@type": "ListItem", position: 2, name: "Cities", item: toAbsoluteUrl(localePath("/cities", locale)) },
      { "@type": "ListItem", position: 3, name: cityName, item: toAbsoluteUrl(localePath(cityPath(city), locale)) },
      { "@type": "ListItem", position: 4, name: String(service.name || "Service"), item: canonicalUrl },
    ],
  };

  return (
    <main className="min-h-screen bg-[#050505] px-3.5 py-4 text-white sm:px-6 sm:py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(serviceJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }} />
      <div className="mx-auto max-w-4xl space-y-3.5 sm:space-y-6">
        <header className="rounded-[22px] border border-white/12 bg-white/[0.03] p-4 sm:rounded-[28px] sm:p-6">
          <p className="text-[11px] uppercase tracking-[0.16em] text-emerald-100/78">{ui.service}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.02em]">{service.name}</h1>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/65">
            <span className="rounded-full border border-white/14 bg-white/6 px-3 py-1">{cityName}</span>
            <span className="rounded-full border border-white/14 bg-white/6 px-3 py-1">{String(service.type || "service")}</span>
            {service.price_tier ? (
              <span className="rounded-full border border-amber-200/18 bg-amber-200/8 px-3 py-1 text-amber-100">
                {service.price_tier}
              </span>
            ) : null}
          </div>
        </header>

        <section className="rounded-[20px] border border-white/12 bg-white/[0.03] p-4 sm:rounded-[24px] sm:p-6">
          <h2 className="text-lg font-semibold">{ui.serviceAbout}</h2>
          <FormattedDescription className="mt-3 text-sm leading-7 text-white/82" value={service.description} />
        </section>

        <section className="rounded-[20px] border border-white/12 bg-white/[0.03] p-4 sm:rounded-[24px] sm:p-6">
          <h2 className="text-lg font-semibold">Practical details</h2>
          <div className="mt-3 space-y-2 text-sm text-white/82">
            {service.provider_name ? <p><span className="text-white/55">Provider:</span> {service.provider_name}</p> : null}
            {service.location ? <p><span className="text-white/55">Area:</span> {service.location}</p> : null}
            {service.hours ? <p><span className="text-white/55">Availability:</span> {service.hours}</p> : null}
            {service.contact ? <p><span className="text-white/55">Contact:</span> {service.contact}</p> : null}
          </div>
          {officialUrl ? <OfficialExternalLink href={officialUrl} kind="service" className="mt-5 sm:max-w-sm" /> : null}
        </section>

        <EntityPracticalIntel entity={service} kind="service" compact={false} />

        <nav className="flex flex-wrap gap-2">
          <Link href={localePath(cityPath(city), locale)} className="rounded-full border border-white/16 bg-white/[0.04] px-4 py-2 text-xs uppercase tracking-[0.12em] text-white/84">
            Back to {cityName}
          </Link>
          <CityPanelButton city={city} entityKind="service" entityId={String(service.id)} className="rounded-full border border-emerald-200/26 bg-emerald-200/12 px-4 py-2 text-xs uppercase tracking-[0.12em] text-emerald-100">
            Open in city panel
          </CityPanelButton>
        </nav>
      </div>
    </main>
  );
}
