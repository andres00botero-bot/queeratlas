"use client";

import VenueLocalInsight from "./VenueLocalInsight";
import { MapPin, Star } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { hotelBookingCopy } from "@/lib/hotelPresentation";
import { getEntityAddressLabel, normalizeExternalUrl } from "@/features/city/adminDrawerFeature";
import AmbassadorLink from "@/components/ambassador/AmbassadorLink";
import VenueGallery from "@/components/ambassador/VenueGallery";
import VibeTagChips from "@/components/ui/VibeTagChips";
import FormattedDescription from "@/components/ui/FormattedDescription";
import SafetyShields from "./SafetyShields";
import HotelBooking from "./HotelBooking";
import HotelKnowBeforeYouGo from "./HotelKnowBeforeYouGo";
import SelectedEntityMiniMap from "./SelectedEntityMiniMap";
import OfficialExternalLink from "@/components/ui/OfficialExternalLink";
import styles from "./HotelView.module.css";

export default function HotelSummary({ place, cityName, rating, reviewCount, safety, hasSafety, onOpenReviews, showPlaceOnMap, upcomingEvents }) {
  const { t, locale } = useLocale();
  const c = hotelBookingCopy(locale);
  const score = value => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  return (
    <div className={styles.summary}>
      <header className={styles.hero}>
        <div className={styles.heroAccent} aria-hidden="true" />
        <p className={styles.eyebrow}>{cityName || place.city}<span aria-hidden="true"> / </span>{t("city.hotel", "Hotel")}</p>
        <h2>{place.name}</h2>
        <p className={styles.address}><MapPin size={16} aria-hidden="true" /><span>{getEntityAddressLabel(place)}</span></p>
        <VibeTagChips entity={place} tone="cyan" showLegacy includeTypeFallback includeMixedFallback />
        <button type="button" className={styles.reviewsLink} onClick={onOpenReviews}>
          {reviewCount > 0 && rating > 0 && <span className={styles.rating}><Star size={16} fill="currentColor" aria-hidden="true" /><span>{score(rating)}<small> / 5</small></span></span>}
          {hasSafety && <span className={styles.safety}><span className="sr-only">{t("city.safety", "Safety")} </span><SafetyShields value={Math.round(safety)} activeClassName="text-cyan-200" inactiveClassName="text-white/45" /><span>{score(safety)}/5</span></span>}
          <span>{t("city.reviews", "Reviews")} · {reviewCount}<span aria-hidden="true"> ↗</span></span>
        </button>
      </header>

      <AmbassadorLink kind="venue" entity={place} />
      <HotelBooking place={{ ...place, city: place.city || cityName }} />
      <VenueGallery venue={place} />

      <section className={styles.story}>
        <p className={styles.sectionEyebrow}>{t("city.hotelDetails", "Hotel details")}</p>
        <h3>{c.aboutHotel}</h3>
        <FormattedDescription className={styles.description} value={place.description} />
      </section>

      <HotelKnowBeforeYouGo place={place} t={t} variant="hotel" />
      <VenueLocalInsight venue={place} />
      <SelectedEntityMiniMap entity={place} kind="venue" onExpand={showPlaceOnMap} />
      {upcomingEvents}
      {place.link && <div className={styles.official}><OfficialExternalLink href={normalizeExternalUrl(place.link)} kind="venue" /></div>}
    </div>
  );
}
