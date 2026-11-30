import { descriptionPlainText } from "@/lib/descriptionFormat";
import { getCityHeroCopy } from "@/features/city/cityHeroCopy";

export const LIVE_VIBE_COOLDOWN_MS = 30 * 1000;

export { getCityHeroCopy };

export function polishGuideText(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

export function polishVenueDescription(place) {
  return descriptionPlainText(place?.description);
}

export function polishEventDescription(event) {
  return descriptionPlainText(event?.description);
}
