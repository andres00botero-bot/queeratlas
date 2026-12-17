export function isVenueView(place) {
  const type = String(place?.type || "").trim().toLowerCase();
  return Boolean(type) && type !== "hotel";
}

const copy = {
  en: { about: "About this venue", visit: "Plan your visit" },
  es: { about: "Acerca de este lugar", visit: "Prepara tu visita" },
  fr: { about: "À propos de ce lieu", visit: "Préparez votre visite" },
  de: { about: "Über diesen Ort", visit: "Plane deinen Besuch" },
  pt: { about: "Sobre este espaço", visit: "Planeia a tua visita" },
};
export function venueDesignCopy(locale) { return copy[locale] || copy.en; }
