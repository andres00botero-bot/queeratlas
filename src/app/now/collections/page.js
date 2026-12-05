import { serializeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import { headers } from "next/headers";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, Compass, Waves, Music2, Heart, Coffee, MapPin, Sparkles, CalendarDays, BookOpen, Accessibility, BedDouble, Search } from "lucide-react";
import { getCollectionsDiscoveryCopy } from "@/lib/i18n/collectionsDiscovery";
import { COLLECTION_PHOTOGRAPHY, FEATURED_COLLECTIONS } from "@/lib/collectionPhotography";
import styles from "./CollectionsDiscovery.module.css";
import { ATLAS_COLLECTIONS, ATLAS_COLLECTION_FILTERS } from "@/lib/atlasCollections";
import { getLocalizedAtlasCollection } from "@/lib/atlasCollectionTranslations";
import { QA_ORGANIZATION_ID, QA_SITE_URL, QA_WEBSITE_ID } from "@/lib/seo/entityAuthority";
import { getMessage } from "@/lib/i18n/messages";
import { normalizeLocale } from "@/lib/i18n/locales";
import { localePath, localizedAlternates, localizedOpenGraphUrl, openGraphLocale } from "@/lib/seo/localizedSeo";

const metadata = {
  title: "Atlas Collections | Best Queer Travel, Stays, Events & Culture",
  description: "Explore researched LGBTQ+ travel collections for queer-owned stays, honeymoons, affordable city breaks, sapphic travel, events, wellness, food, nightlife, and beaches.",
  keywords: ["queer travel collections", "best LGBTQ honeymoon destinations", "queer owned hotels", "affordable LGBTQ city breaks", "sapphic solo travel", "gay travel over 40", "body positive gay destinations", "LGBTQ weekend trips", "queer nightlife without techno"],
  alternates: { canonical: "/now/collections" },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Atlas Collections | Queer Atlas",
    description: "Queer places, stays, events, and city routes selected for how they actually work as a trip.",
    url: "/now/collections",
    type: "website",
  },
};

export async function generateMetadata() {
  const requestHeaders = await headers();
  const locale = normalizeLocale(requestHeaders.get("x-qa-locale"));
  if (locale === "de") {
    return {
      ...metadata,
      alternates: localizedAlternates("/now/collections", locale),
      title: "Atlas-Kollektionen | Queere Reisen, Aufenthalte, Events & Kultur",
      description: "Entdecke recherchierte LGBTQ+ Reisekollektionen zu queergeführten Unterkünften, Flitterwochen, bezahlbaren Städtereisen, sapphischen Reisen, Events, Wellness, Essen, Nachtleben und Stränden.",
      openGraph: { ...metadata.openGraph, url: localizedOpenGraphUrl("/now/collections", locale), locale: openGraphLocale(locale), title: "Atlas-Kollektionen | Queer Atlas", description: "Queere Orte, Aufenthalte, Events und Stadtrouten – ausgewählt danach, wie sie auf einer Reise wirklich funktionieren." },
    };
  }
  if (locale === "fr") {
    return {
      ...metadata,
      alternates: localizedAlternates("/now/collections", locale),
      title: "Collections Atlas | Voyages, séjours, événements et culture queer",
      description: "Explorez des collections de voyage LGBTQ+ documentées : hébergements queer, lunes de miel, escapades urbaines à petit budget, voyages saphiques, événements, bien-être, gastronomie, vie nocturne et plages.",
      openGraph: { ...metadata.openGraph, url: localizedOpenGraphUrl("/now/collections", locale), locale: openGraphLocale(locale), title: "Collections Atlas | Queer Atlas", description: "Lieux, séjours, événements et itinéraires queer sélectionnés selon leur véritable intérêt pour un voyage." },
    };
  }
  if (locale !== "es") return { ...metadata, alternates: localizedAlternates("/now/collections", locale), openGraph: { ...metadata.openGraph, url: localizedOpenGraphUrl("/now/collections", locale), locale: openGraphLocale(locale) } };

  return {
    ...metadata,
    alternates: localizedAlternates("/now/collections", locale),
    title: "Colecciones Atlas | Mejores viajes, estancias, eventos y cultura queer",
    description: "Explora colecciones de viaje LGBTQ+ investigadas sobre alojamientos queer, lunas de miel, escapadas urbanas asequibles, viajes sáficos, eventos, bienestar, comida, vida nocturna y playas.",
    openGraph: {
      ...metadata.openGraph,
      url: localizedOpenGraphUrl("/now/collections", locale),
      locale: openGraphLocale(locale),
      title: "Colecciones Atlas | Queer Atlas",
      description: "Lugares queer, estancias, eventos y rutas urbanas seleccionados por cómo funcionan realmente como viaje.",
    },
  };
}


const FILTER_ICONS = { nightlife: Music2, beach: Waves, women: Heart, hidden: Coffee, neighborhoods: MapPin, solo: Compass, events: CalendarDays, culture: BookOpen, access: Accessibility, stays: BedDouble };
const FILTER_COLOURS = { nightlife: "#a4edf0", beach: "#f2b38b", women: "#e6acd6", hidden: "#d8c6a5", neighborhoods: "#a4edf0", solo: "#b9aaf0", events: "#f2b38b", culture: "#b9aaf0", access: "#a4edf0", stays: "#e6acd6" };

function collectionTimestamp(collection) {
  const timestamp = Date.parse(collection.updatedAt || collection.updated || "");
  return Number.isFinite(timestamp) ? timestamp : 0;
}
function collectionFilterLabel(filter, t) { return t(`now.collectionFilter.${filter.id}`, filter.label); }
function citySummary(collection) {
  const cities = [...new Set(collection.cities)];
  return cities.slice(0, 2).join(" · ") + (cities.length > 2 ? ` +${cities.length - 2}` : "");
}
function categoryLabel(collection, t) {
  const filter = ATLAS_COLLECTION_FILTERS.find((item) => item.id === collection.filter);
  return filter ? collectionFilterLabel(filter, t) : collection.eyebrow;
}
function FeaturedCollection({ collection, photo, lead, locale, copy, t }) {
  return (
    <Link href={localePath(collection.href, locale)} className={styles.feature} prefetch={false} aria-label={`${copy.explore}: ${collection.title}`}>
      <Image src={photo.src} alt="" fill sizes="(max-width: 639px) 100vw, (max-width: 1240px) 55vw, 700px" className={styles.photo} preload={lead} />
      <div className={styles.featureTop}><span className={styles.featureBadge}>{categoryLabel(collection, t)}</span><span className={styles.destination}>{photo.location}</span></div>
      <div className={styles.featureContent}>
        <h3>{collection.title}</h3>
        {lead && <p className={styles.featureSummary}>{collection.summary}</p>}
        <div className={styles.featureAction}><span>{copy.explore}</span><ArrowUpRight size={20} aria-hidden="true" /></div>
      </div>
    </Link>
  );
}
function CollectionCard({ collection, locale, copy, t }) {
  const Icon = FILTER_ICONS[collection.filter] || Sparkles;
  return (
    <Link href={localePath(collection.href, locale)} prefetch={false} className={styles.card} style={{ "--accent": FILTER_COLOURS[collection.filter] || "#a4edf0" }} aria-label={`${copy.explore}: ${collection.title}`}>
      <div className={styles.cardCategory}><span>{categoryLabel(collection, t)}</span><Icon size={22} strokeWidth={1.6} aria-hidden="true" /></div>
      <h3>{collection.title}</h3>
      <p className={styles.cardDescription}>{collection.summary}</p>
      <div className={styles.cardMeta}><span><strong>{collection.items.length} {copy.places}</strong><br />{citySummary(collection)}</span><ArrowUpRight className={styles.cardArrow} size={19} aria-hidden="true" /></div>
    </Link>
  );
}

export default async function AtlasCollectionsIndexPage({ searchParams }) {
  const requestHeaders = await headers();
  const locale = normalizeLocale(requestHeaders.get("x-qa-locale"));
  const t = (key, fallback) => getMessage(locale, key, fallback);
  const copy = getCollectionsDiscoveryCopy(locale);
  const collections = ATLAS_COLLECTIONS.map((collection) => getLocalizedAtlasCollection(collection, locale));
  const params = await searchParams;
  const requestedFilter = String(params?.type || "all").trim().toLowerCase();
  const filter = ATLAS_COLLECTION_FILTERS.some((item) => item.id === requestedFilter) ? requestedFilter : "all";
  const query = String(params?.q || "").trim().slice(0, 160);
  const requestedSort = String(params?.sort || "curated");
  const sort = ["curated", "verified", "az"].includes(requestedSort) ? requestedSort : "curated";
  const hasFilters = filter !== "all" || Boolean(query) || sort !== "curated";
  const visible = collections.filter((collection) => {
    if (filter !== "all" && collection.filter !== filter) return false;
    return !query || [collection.title, collection.summary, collection.bestFor, collection.mood, ...collection.tags, ...collection.cities, ...collection.items].join(" ").toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale));
  }).sort((a, b) => sort === "verified" ? collectionTimestamp(b) - collectionTimestamp(a) : sort === "az" ? a.title.localeCompare(b.title, locale) : collections.indexOf(a) - collections.indexOf(b));
  const featured = hasFilters ? [] : FEATURED_COLLECTIONS.map((item) => ({ collection: collections.find((collection) => collection.slug === item.slug), photo: COLLECTION_PHOTOGRAPHY.find((photo) => photo.key === item.photo) })).filter((item) => item.collection && item.photo);
  const featuredIds = new Set(featured.map((item) => item.collection.id));
  const library = visible.filter((collection) => !featuredIds.has(collection.id));
  const jsonLd = {
    "@context": "https://schema.org", "@graph": [
      { "@type": "CollectionPage", "@id": `${QA_SITE_URL}${localePath("/now/collections", locale)}`, url: `${QA_SITE_URL}${localePath("/now/collections", locale)}`, name: t("now.collections", "Atlas Collections"), description: copy.intro, isPartOf: { "@id": QA_WEBSITE_ID }, publisher: { "@id": QA_ORGANIZATION_ID }, mainEntity: { "@type": "ItemList", numberOfItems: visible.length, itemListElement: visible.map((collection, index) => ({ "@type": "ListItem", position: index + 1, url: `${QA_SITE_URL}${localePath(collection.href, locale)}`, name: collection.title })) } },
      { "@type": "BreadcrumbList", itemListElement: [ { "@type": "ListItem", position: 1, name: t("nav.home", "Home"), item: `${QA_SITE_URL}${localePath("/", locale)}` }, { "@type": "ListItem", position: 2, name: t("now.collections", "Atlas Collections"), item: `${QA_SITE_URL}${localePath("/now/collections", locale)}` } ] },
    ],
  };
  const discoveryPath = localePath("/now/collections", locale);
  return (
    <main className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <div className={styles.shell}>
        <nav className={styles.breadcrumb} aria-label={t("now.breadcrumb", "Breadcrumb")}><Link href={localePath("/", locale)}>{t("nav.home", "Home")}</Link><span aria-hidden="true">/</span><span>{t("now.collections", "Atlas Collections")}</span></nav>
        <header className={styles.header}>
          <p className={styles.eyebrow}>{copy.eyebrow}</p>
          <h1>{t("now.collections", "Atlas Collections")}</h1>
          <p className={styles.intro}>{copy.intro}</p>
          <a className={styles.browseLink} href="#discover-collections">{copy.introLink}<ArrowDown size={16} aria-hidden="true" /></a>
        </header>
        {featured.length > 0 && <section aria-labelledby="featured-collections-heading"><h2 id="featured-collections-heading" className={styles.featuredHeading}>{copy.featured}</h2><div className={styles.featured}>{featured.map(({ collection, photo }, index) => <FeaturedCollection key={collection.id} collection={collection} photo={photo} lead={index === 0} locale={locale} copy={copy} t={t} />)}</div></section>}
        <section id="discover-collections" className={styles.library} aria-labelledby="collections-library-heading">
          <div className={styles.libraryHeader}><h2 id="collections-library-heading">{copy.library}</h2><p className={styles.count}>{visible.length} {copy.collectionCount}</p></div>
          <form action={`${discoveryPath}#discover-collections`} className={styles.toolbar}>
            <label className={styles.field} htmlFor="collection-search">{copy.search}<input id="collection-search" name="q" type="search" defaultValue={query} placeholder={copy.placeholder} maxLength={160} /></label>
            <label className={styles.field} htmlFor="collection-type">{copy.category}<select id="collection-type" name="type" defaultValue={filter}>{ATLAS_COLLECTION_FILTERS.map((item) => <option key={item.id} value={item.id}>{collectionFilterLabel(item, t)}</option>)}</select></label>
            <label className={styles.field} htmlFor="collection-sort">{copy.sort}<select id="collection-sort" name="sort" defaultValue={sort}><option value="curated">{copy.curated}</option><option value="verified">{copy.recent}</option><option value="az">{copy.alphabetical}</option></select></label>
            <button type="submit" className={styles.submit}>{copy.apply}</button>
          </form>
          <div className={styles.filterStatus}>{hasFilters && <Link href={`${discoveryPath}#discover-collections`}>{copy.clear}</Link>}</div>
          {library.length > 0 ? <ul className={styles.grid}>{library.map((collection) => <li key={collection.id}><CollectionCard collection={collection} locale={locale} copy={copy} t={t} /></li>)}</ul> : <div className={styles.empty}><Search size={26} aria-hidden="true" style={{ marginInline: "auto", marginBottom: "1rem", color: "#a4edf0" }} /><h3>{copy.empty}</h3><p>{copy.emptyHint}</p><Link className={styles.browseLink} href={`${discoveryPath}#discover-collections`}>{copy.clear}</Link></div>}
        </section>
        <footer className={styles.footer}>
          <p>{t("now.collectionFooter", "Every collection distinguishes dedicated queer spaces from recurring events and records when its selections were last reviewed.")}</p>
          <div className={styles.footerLinks}><Link href={localePath("/editorial-policy", locale)}>{t("now.editorialPolicy", "Editorial policy")}</Link><Link href={localePath("/sources-and-reviews", locale)}>{t("now.sourcesReviews", "Sources & reviews")}</Link></div>
          <nav aria-label={copy.context} className={styles.footerLinks}><Link href={localePath("/now/news", locale)}>{t("now.news", "News")}</Link><Link href={localePath("/now/voices", locale)}>{t("now.voices", "Voices")}</Link><Link href={localePath("/now/rankings", locale)}>{t("now.rankings", "Rankings")}</Link><Link href={localePath("/now/data", locale)}>{t("now.dataReports", "Data & Reports")}</Link></nav>
          {featured.length > 0 && <details className={styles.credits}><summary>{copy.credits}</summary><p>{copy.photoNote}</p><ul>{COLLECTION_PHOTOGRAPHY.map((photo) => <li key={photo.key}><a href={photo.source} target="_blank" rel="noreferrer">{photo.title}</a> — {photo.author} · <a href={photo.licenceUrl} target="_blank" rel="noreferrer">{photo.licence}</a></li>)}</ul></details>}
        </footer>
      </div>
    </main>
  );
}
