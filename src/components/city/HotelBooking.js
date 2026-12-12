"use client";

import { useRef } from "react";
import { ArrowUpRight, BedDouble } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getBookingAffiliateLink } from "@/lib/bookingAffiliate";
import { hotelBookingCopy } from "@/lib/hotelPresentation";
import { trackKpiEvent } from "@/lib/analytics";
import { useBookingPilotImpression } from "./useBookingPilotImpression";
import styles from "./HotelBooking.module.css";

export default function HotelBooking({ place, locale: explicitLocale, placement = "hotel_detail" }) {
  const { locale: currentLocale } = useLocale();
  const locale = explicitLocale || currentLocale;
  const c = hotelBookingCopy(locale);
  const href = getBookingAffiliateLink(place, { placement, locale });
  const ref = useRef(null);
  const city = String(place.city || "");
  useBookingPilotImpression(ref, { enabled: Boolean(href), targetType: "place", targetId: place.id, placement, locale, city, pilot: "hotel_v1" });
  if (!href) return null;
  return (
    <section ref={ref} className={styles.panel} aria-label={`${c.stay}: ${place.name}`} data-booking-pilot="hotel_v1">
      <div className={styles.heading}>
        <span className={styles.icon}><BedDouble size={22} aria-hidden="true" /></span>
        <div><p className={styles.eyebrow}>{c.stay}</p><h3>{c.title}</h3></div>
      </div>
      <p className={styles.hint}>{c.hint}</p>
      <a href={href} target="_blank" rel="sponsored noopener noreferrer" className={styles.action} aria-label={`${c.hotelAction}: ${place.name} · Booking.com`}
        onClick={() => trackKpiEvent("booking_affiliate_clicked", { city, targetType: "place", targetId: String(place.id), meta: { partner: "booking", pilot: "hotel_v1", placement, locale } })}>
        <span>{c.hotelAction}<small>{c.partner}</small></span><ArrowUpRight size={20} aria-hidden="true" />
      </a>
      <p className={styles.disclosure}>{c.disclosure}</p>
    </section>
  );
}
