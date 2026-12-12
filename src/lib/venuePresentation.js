export function isVenueView(place) {
  const type = String(place?.type || "").trim().toLowerCase();
  return Boolean(type) && type !== "hotel";
}

const copy = {
  en: { about: "Inside this place", visit: "Plan your visit" },
  es: { about: "Conoce el lugar", visit: "Prepara tu visita" },
  fr: { about: "Découvrez ce lieu", visit: "Préparez votre visite" },
  de: { about: "Entdecke diesen Ort", visit: "Plane deinen Besuch" },
  pt: { about: "Conhece o espaço", visit: "Planeia a tua visita" },
};
export function venueDesignCopy(locale) { return copy[locale] || copy.en; }
