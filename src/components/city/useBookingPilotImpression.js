"use client";

import { useEffect, useRef } from "react";
import { trackKpiEvent } from "@/lib/analytics";

export function useBookingPilotImpression(ref, { enabled = true, targetType, targetId, placement, locale, city = "berlin", pilot = "berlin_v1" }) {
  const seen = useRef(new Set());
  useEffect(() => {
    if (!enabled || !ref.current || typeof IntersectionObserver === "undefined"
      || ["localhost", "127.0.0.1"].includes(window.location.hostname)) return;
    const key = `${city}:${targetType}:${targetId}:${placement}:${locale}`;
    if (seen.current.has(key)) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.35)) return;
      seen.current.add(key);
      trackKpiEvent("affiliate_offer_viewed", { city, targetType, targetId: String(targetId), meta: { partner: "booking", pilot, placement, locale } });
      observer.disconnect();
    }, { threshold: 0.35 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [city, enabled, locale, pilot, placement, ref, targetId, targetType]);
}
