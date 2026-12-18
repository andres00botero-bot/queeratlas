const calendars = {
  de: ["Queerer Veranstaltungskalender weltweit", "Finde Pride-Termine, queere Partys und Community-Events nach Datum und Reiseziel."],
  es: ["Calendario mundial de eventos LGBTQ+", "Encuentra fiestas queer, fechas del Orgullo y encuentros de la comunidad por fecha y destino."],
  fr: ["Calendrier mondial des événements LGBTQ+", "Trouvez des soirées queer, des marches des fiertés et des rencontres par date et par destination."],
  pt: ["Calendário mundial de eventos LGBTQ+", "Encontre festas queer, datas do Orgulho e encontros da comunidade por data e destino."],
};

export function eventSectionCopy(section, locale, config) {
  const copy = section === "calendar" && calendars[locale];
  return copy ? { ...config, title: copy[0], name: copy[0], description: copy[1] } : config;
}

export function venueLocaleCopy(locale, name, city, entity = {}) {
  const labels = {
    de: ["in", "Karte und Infos", "Auf der Karte ansehen und praktische Informationen für deinen Besuch finden."],
    es: ["en", "Mapa y guía", "Consulta el mapa y la información práctica para preparar tu visita."],
    pt: ["em", "Mapa e guia", "Veja a localização no mapa e informações úteis para planejar a visita."],
    fr: ["à", "Carte et infos", "Consultez la carte et les informations pratiques pour préparer votre visite."],
  };
  const words = labels[locale];
  if (!words) return null;
  const heading = name.toLowerCase().includes(city.toLowerCase()) ? name : `${name} ${words[0]} ${city}`;
  const categories = {
    de: { hotel: "Hotel", sauna: "Sauna", club: "Club", bar: "Bar", cruise_club: "Cruising-Club", cruising_area: "Cruising-Ort", restaurant: "Restaurant", cafe: "Café", store: "Shop" },
    es: { hotel: "Hotel", sauna: "Sauna", club: "Club", bar: "Bar", cruise_club: "Club de cruising", cruising_area: "Zona de cruising", restaurant: "Restaurante", cafe: "Café", store: "Tienda" },
    fr: { hotel: "Hôtel", sauna: "Sauna", club: "Club", bar: "Bar", cruise_club: "Club de cruising", cruising_area: "Lieu de cruising", restaurant: "Restaurant", cafe: "Café", store: "Boutique" },
    pt: { hotel: "Hotel", sauna: "Sauna", club: "Clube", bar: "Bar", cruise_club: "Clube de cruising", cruising_area: "Zona de cruising", restaurant: "Restaurante", cafe: "Café", store: "Loja" },
  };
  const category = categories[locale]?.[entity.type];
  const addressLabels = { de: "Adresse", es: "Dirección", fr: "Adresse", pt: "Morada" };
  const specificCopy = entity.descriptionLocale === locale ? String(entity.description || "").replace(/\s+/g, " ").trim() : "";
  const description = specificCopy || `${heading}${category ? ` · ${category}` : ""}.${entity.location ? ` ${addressLabels[locale]}: ${entity.location}.` : ""} ${words[2]}`;
  return {
    title: `${heading} | ${category || words[1]} | Queer Atlas`,
    description: description.length > 165 ? `${description.slice(0, 162).replace(/\s+\S*$/, "")}…` : description,
  };
}

export function entityLocaleCopy(locale, name, city, kind, date = "", entity = {}) {
  const base = venueLocaleCopy(locale, name, city, entity);
  if (!base) return null;
  const labels = {
    de: { event: "Veranstaltungsinfos", service: "Serviceinfos" },
    es: { event: "Guía del evento", service: "Guía de servicios" },
    pt: { event: "Guia do evento", service: "Guia de serviços" },
    fr: { event: "Détails de l’événement", service: "Détails du service" },
  };
  if (!labels[locale]) return null;
  return {
    title: base.title.replace(/ \| .*$/, " | " + labels[locale][kind]),
    description: base.description + (kind === "event" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? " " + date + "." : ""),
  };
}
