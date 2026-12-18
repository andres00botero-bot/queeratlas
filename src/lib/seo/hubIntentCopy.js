const copy = {
  nightlife: {
    en: ["Queer nightlife by city", "Choose a destination, then compare its bars, clubs and music scenes. Open a local guide for venues, visiting details and relevant events."],
    es: ["Vida nocturna queer por ciudad", "Elige un destino y compara bares, clubs y escenas musicales. Abre una guía local para ver lugares, detalles de visita y eventos relevantes."],
    de: ["Queeres Nachtleben nach Stadt", "Wähle ein Reiseziel und vergleiche Bars, Clubs und Musikszenen. Öffne einen lokalen Guide für Orte, Besuchshinweise und passende Events."],
    fr: ["Vie nocturne queer par ville", "Choisissez une destination, puis comparez bars, clubs et scènes musicales. Ouvrez un guide local pour les lieux, les visites et les événements."],
    pt: ["Vida noturna queer por cidade", "Escolha um destino e compare bares, clubes e cenas musicais. Abra um guia local para ver lugares, detalhes de visita e eventos relevantes."],
  },
  safety: {
    en: ["LGBTQ+ travel safety advice", "Read practical travel advice and choose a city for local context. Use the QARI map for country risk information, alongside current official guidance."],
    es: ["Consejos de seguridad para viajeros LGBTQ+", "Consulta consejos prácticos y elige una ciudad para conocer el contexto local. Usa QARI para el riesgo por país, junto con avisos oficiales actuales."],
    de: ["LGBTQ+ Reisesicherheit: praktische Hinweise", "Lies praktische Reisehinweise und wähle eine Stadt für lokalen Kontext. Nutze QARI für Länderrisiken und beachte aktuelle offizielle Empfehlungen."],
    fr: ["Conseils de sécurité pour les voyages LGBTQ+", "Consultez les conseils pratiques et choisissez une ville pour le contexte local. Utilisez QARI pour les risques par pays, avec les avis officiels actuels."],
    pt: ["Conselhos de segurança para viagens LGBTQ+", "Leia conselhos práticos e escolha uma cidade para conhecer o contexto local. Use o QARI para riscos por país, junto das recomendações oficiais atuais."],
  },
  events: {
    en: ["LGBTQ+ events by city", "Choose a city for its tonight and weekly event guides. For different dates or a trip around Pride, use the full Atlas event calendar."],
    es: ["Eventos LGBTQ+ por ciudad", "Elige una ciudad para sus guías de esta noche y esta semana. Para otras fechas o un viaje por el Orgullo, usa el calendario completo del Atlas."],
    de: ["LGBTQ+ Events nach Stadt", "Wähle eine Stadt für Events heute Abend und diese Woche. Nutze den vollständigen Atlas-Kalender für andere Termine oder eine Reise zur Pride."],
    fr: ["Événements LGBTQ+ par ville", "Choisissez une ville pour les événements de ce soir et de la semaine. Pour d’autres dates ou un voyage pour la Pride, utilisez le calendrier complet."],
    pt: ["Eventos LGBTQ+ por cidade", "Escolha uma cidade para os guias desta noite e desta semana. Para outras datas ou uma viagem para o Pride, use o calendário completo do Atlas."],
  },
  cafes: {
    en: ["Queer cafés and daytime places", "Choose a city for cafés and places to spend time during the day. Open individual listings for location, visiting information and relevant community context."],
    es: ["Cafés queer y lugares de día", "Elige una ciudad para encontrar cafés y espacios diurnos. Consulta cada ficha para conocer ubicación, información de visita y contexto comunitario."],
    de: ["Queere Cafés und Orte für tagsüber", "Wähle eine Stadt für Cafés und Tagesorte. Öffne einzelne Einträge für Lage, Besuchshinweise und passenden Community-Kontext."],
    fr: ["Cafés queer et lieux de journée", "Choisissez une ville pour découvrir cafés et espaces de journée. Consultez chaque fiche pour sa localisation, les visites et son contexte communautaire."],
    pt: ["Cafés queer e lugares de dia", "Escolha uma cidade para encontrar cafés e espaços diurnos. Abra cada ficha para ver localização, informação de visita e contexto comunitário."],
  },
  community: {
    en: ["Lesbian and sapphic nightlife", "Find city guides to lesbian and sapphic spaces, recurring nights and relevant events. Read how each listing describes its audience and community focus."],
    es: ["Vida nocturna lésbica y sáfica", "Encuentra guías de espacios, noches recurrentes y eventos lésbicos y sáficos. Consulta cómo cada lugar describe su público y enfoque comunitario."],
    de: ["Lesbisches und sapphisches Nachtleben", "Finde Stadtguides für lesbische und sapphische Orte, regelmäßige Abende und Events. Lies die Angaben zu Publikum und Community-Schwerpunkt."],
    fr: ["Vie nocturne lesbienne et sapphique", "Trouvez des guides de lieux, soirées régulières et événements lesbiens et sapphiques. Consultez le public et l’ancrage communautaire de chaque lieu."],
    pt: ["Vida noturna lésbica e sáfica", "Encontre guias de espaços, noites regulares e eventos lésbicos e sáficos. Leia como cada lugar descreve o seu público e foco comunitário."],
  },
};
export function hubIntentCopy(key, locale = "en") {
  const value = copy[key]?.[locale] || copy[key]?.en;
  return value ? { title: value[0], description: value[1] } : {};
}

export function hubFaqCopy(locale, cityCount, routeCount) {
  const entries = {
    en: [["How do I use these guides?", "Choose a city, open the relevant category and compare individual listings. Use the event calendar when your plans depend on a particular date."], ["Which destinations are included?", `${cityCount} cities currently have ${routeCount} local guides or event links here. Coverage depends on the available published information.`], ["Where should I confirm visiting details?", "Open the individual listing and use its official links where provided. Confirm time-sensitive information with the venue or organiser before your visit."]],
    es: [["¿Cómo uso estas guías?", "Elige una ciudad, abre la categoría relevante y compara las fichas. Usa el calendario de eventos si tus planes dependen de una fecha concreta."], ["¿Qué destinos están incluidos?", `Actualmente hay ${routeCount} guías locales o enlaces de eventos para ${cityCount} ciudades. La cobertura depende de la información publicada disponible.`], ["¿Dónde confirmo los detalles de visita?", "Abre la ficha y usa los enlaces oficiales disponibles. Confirma la información que pueda cambiar con el lugar o el organizador antes de ir."]],
    de: [["Wie nutze ich diese Guides?", "Wähle eine Stadt, öffne die passende Kategorie und vergleiche einzelne Einträge. Nutze den Eventkalender, wenn dein Besuch von einem bestimmten Datum abhängt."], ["Welche Reiseziele sind enthalten?", `Derzeit gibt es ${routeCount} lokale Guides oder Eventlinks für ${cityCount} Städte. Die Abdeckung hängt von den veröffentlichten Informationen ab.`], ["Wo bestätige ich Besuchsdetails?", "Öffne den Eintrag und nutze vorhandene offizielle Links. Bestätige zeitabhängige Angaben vor dem Besuch beim Ort oder Veranstalter."]],
    fr: [["Comment utiliser ces guides ?", "Choisissez une ville, ouvrez la catégorie pertinente et comparez les fiches. Utilisez le calendrier si votre visite dépend d’une date précise."], ["Quelles destinations sont incluses ?", `${routeCount} guides locaux ou liens d’événements couvrent actuellement ${cityCount} villes. La couverture dépend des informations publiées disponibles.`], ["Où confirmer les détails de visite ?", "Ouvrez la fiche et utilisez les liens officiels disponibles. Confirmez les informations susceptibles de changer auprès du lieu ou de l’organisateur avant la visite."]],
    pt: [["Como usar estes guias?", "Escolha uma cidade, abra a categoria relevante e compare as fichas. Use o calendário de eventos quando os planos dependerem de uma data específica."], ["Que destinos estão incluídos?", `Existem atualmente ${routeCount} guias locais ou ligações de eventos para ${cityCount} cidades. A cobertura depende da informação publicada disponível.`], ["Onde confirmar os detalhes da visita?", "Abra a ficha e use as ligações oficiais disponíveis. Confirme informações que possam mudar com o local ou organizador antes da visita."]],
  };
  return (entries[locale] || entries.en).map(([question, answer]) => ({ question, answer }));
}
