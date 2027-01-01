"use client";

import VenueLocalInsight from "./VenueLocalInsight";
import { Clock3, MapPin, Star } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getEntityAddressLabel, normalizeExternalUrl } from "@/features/city/adminDrawerFeature";
import { venueDesignCopy } from "@/lib/venuePresentation";
import AmbassadorLink from "@/components/ambassador/AmbassadorLink";
import VenueGallery from "@/components/ambassador/VenueGallery";
import VibeTagChips from "@/components/ui/VibeTagChips";
import FormattedDescription from "@/components/ui/FormattedDescription";
import OfficialExternalLink from "@/components/ui/OfficialExternalLink";
import SafetyShields from "./SafetyShields";
import VenuePracticalIntel from "./VenuePracticalIntel";
import SelectedEntityMiniMap from "./SelectedEntityMiniMap";
import VenueCategorySymbol from "./VenueCategorySymbol";
import styles from "./VenueView.module.css";

export default function VenueSummary({ place, cityName, typeLabel, rating, reviewCount, safety, safetyCount, hasSafety, onOpenReviews, showPlaceOnMap, quickActions, upcomingEvents }) {
  const { t, locale } = useLocale();
  const c = venueDesignCopy(locale);
  const score = value => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  return <div className={styles.summary}>
    <header className={styles.hero}>
      <div className={styles.identity}><VenueCategorySymbol type={place.type} className={styles.symbol} /><p className={styles.eyebrow}>{cityName || place.city}<span aria-hidden="true"> / </span>{typeLabel}</p></div>
      <h2>{place.name}</h2>
      <div className={styles.vibes}><VibeTagChips entity={place} tone="cyan" showLegacy includeTypeFallback includeMixedFallback /></div>
      <button type="button" className={styles.reviewLink} onClick={onOpenReviews}>
        {reviewCount > 0 && rating > 0 && <span className={styles.rating}><span className="sr-only">{t("city.reviews", "Reviews")} </span><Star size={16} fill="currentColor" aria-hidden="true" />{score(rating)}<small>/ 5</small></span>}
        {hasSafety && <span className={styles.safety}><span className="sr-only">{t("city.safety", "Safety")} </span><SafetyShields value={Math.round(safety)} activeClassName="text-cyan-200" inactiveClassName="text-white/45" />{score(safety)}/5</span>}
        <span className={styles.reviewLabel}>{t("city.reviews", "Reviews")} · {reviewCount}<span aria-hidden="true"> ↗</span></span>
      </button>
      {quickActions && <div className={styles.quickActions}>{quickActions}</div>}
      {place.link && <OfficialExternalLink href={normalizeExternalUrl(place.link)} kind="venue" className={styles.website} />}
    </header>
    <AmbassadorLink kind="venue" entity={place} />
    <VenueGallery venue={place} />
    {place.description && <section className={styles.story}><h3>{c.about}</h3><FormattedDescription className={styles.description} value={place.description} /></section>}
    <div className={styles.intel}><VenuePracticalIntel place={place} compact /><VenueLocalInsight venue={place} /></div>
    <section className={styles.visit}>
      <p className={styles.eyebrow}>{c.visit}</p>
      <div className={styles.visitRow}><MapPin size={17} aria-hidden="true" /><div><h3>{t("city.address", "Address")}</h3><p>{getEntityAddressLabel(place)}</p></div></div>
      <div className={styles.visitRow}><Clock3 size={17} aria-hidden="true" /><div><h3>{t("city.openingHoursLabel", "Opening Hours")}</h3><p>{String(place.hours || "").trim() || t("city.hoursVary", "Hours vary by night. Check official channels before going.")}</p></div></div>
      <SelectedEntityMiniMap entity={place} kind="venue" onExpand={showPlaceOnMap} />
    </section>
    {upcomingEvents}
    {hasSafety && <p className={styles.safetyNote}>{t("city.safetyReviewsBasedOn", "Based on {count} member safety review{suffix}.").replace("{count}", safetyCount).replace("{suffix}", safetyCount === 1 ? "" : "s")}</p>}
  </div>;
}
