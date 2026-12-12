const copy = {
  en: { next: "Next events", empty: "No upcoming events listed yet", calendar: "Explore the city calendar" },
  es: { next: "Próximos eventos", empty: "Aún no hay próximos eventos publicados", calendar: "Explora el calendario de la ciudad" },
  fr: { next: "Prochains événements", empty: "Aucun événement à venir publié pour le moment", calendar: "Explorer le calendrier de la ville" },
  de: { next: "Kommende Events", empty: "Noch keine kommenden Events eingetragen", calendar: "Stadtkalender entdecken" },
  pt: { next: "Próximos eventos", empty: "Ainda não há próximos eventos publicados", calendar: "Explora o calendário da cidade" },
};
export function homeUpdatesCopy(locale) { return copy[locale] || copy.en; }
