// Each category answers a different visitor question. Do not turn these into
// claims about a venue's ownership, audience, safety or tonight's programme.
const copy = {
  "queer-bars": {
    en: ["Gay & queer bars", "Compare bars by neighbourhood, atmosphere and practical visiting details. Open each venue for its stated audience, hours and entry information."],
    es: ["Bares gay y queer", "Compara bares por barrio, ambiente e información práctica. Abre cada lugar para consultar su público, horario y condiciones de entrada."],
    de: ["Gay- und queere Bars", "Vergleiche Bars nach Viertel, Atmosphäre und Besuchshinweisen. Öffne den jeweiligen Ort für Angaben zu Publikum, Zeiten und Einlass."],
  },
  "queer-clubs": {
    en: ["Gay & queer clubs", "Choose a club by its music, programme and entry details. Check the venue and the specific event before making plans for a particular night."],
    es: ["Clubs gay y queer", "Elige un club por su música, programación y condiciones de entrada. Consulta el lugar y el evento concreto antes de planear una noche."],
    de: ["Gay- und queere Clubs", "Wähle einen Club nach Musik, Programm und Einlass. Prüfe den Ort und die konkrete Veranstaltung, bevor du einen bestimmten Abend planst."],
  },
  "lesbian-nightlife": {
    en: ["Lesbian & sapphic nightlife", "Find lesbian and sapphic venues, recurring nights and relevant events. Check which spaces have a dedicated focus and which welcome a broader queer crowd."],
    es: ["Vida nocturna lésbica y sáfica", "Encuentra lugares, noches recurrentes y eventos lésbicos y sáficos. Distingue los espacios con ese enfoque de las alternativas para un público queer más amplio."],
    de: ["Lesbisches und sapphisches Nachtleben", "Finde lesbische und sapphische Orte, regelmäßige Abende und Events. Unterscheide Angebote mit diesem Schwerpunkt von breiteren queeren Alternativen."],
  },
  "queer-hotels": {
    en: ["Gay hotels & LGBTQ-friendly accommodation", "Compare accommodation by neighbourhood, access to the places you want to visit and practical hotel details. Open a hotel guide before checking booking options."],
    es: ["Hoteles gay y alojamiento LGBTQ-friendly", "Compara alojamientos por barrio, acceso a los lugares que quieres visitar e información del hotel. Abre su guía antes de consultar opciones de reserva."],
    de: ["Gay-Hotels und LGBTQ-freundliche Unterkünfte", "Vergleiche Unterkünfte nach Viertel, Lage zu deinen Zielen und Hoteldetails. Öffne den Hotelguide, bevor du Buchungsmöglichkeiten prüfst."],
  },
  "gay-sauna-guide": {
    en: ["Gay saunas & bathhouses", "Compare saunas using the listed facilities, audience and visiting rules. Check each venue for current opening information, admission and membership requirements."],
    es: ["Saunas gay", "Compara saunas por sus instalaciones, público y normas de visita. Consulta cada lugar para conocer horarios, admisión y requisitos de membresía."],
    de: ["Gay-Saunen und Badehäuser", "Vergleiche Saunen nach Ausstattung, Publikum und Besuchsregeln. Prüfe beim jeweiligen Ort Öffnungszeiten, Einlass und mögliche Mitgliedschaft."],
  },
  "queer-cafes": {
    en: ["Queer cafés & daytime places", "Find cafés and daytime places for a coffee, a conversation or a quieter break. Read each listing for its location, opening details and community context."],
    es: ["Cafés queer y lugares de día", "Encuentra cafés y espacios diurnos para tomar algo, conversar o descansar. Consulta la ubicación, los horarios y el contexto comunitario de cada lugar."],
    de: ["Queere Cafés und Orte für tagsüber", "Finde Cafés und Tagesorte für einen Kaffee, ein Gespräch oder eine ruhige Pause. Lies die einzelnen Angaben zu Lage, Öffnung und Community-Kontext."],
  },
  "events-tonight": {
    en: ["LGBTQ+ events tonight", "Check dated events for tonight and verify the displayed date. Open the event for its start time, venue and tickets; related places are not confirmed events."],
    es: ["Eventos LGBTQ+ esta noche", "Consulta eventos de esta noche y comprueba la fecha mostrada. Abre cada evento para ver horario, lugar y entradas; los lugares relacionados no son eventos confirmados."],
    de: ["LGBTQ+ Events heute Abend", "Prüfe datierte Events für heute Abend und beachte das angezeigte Datum. Öffne das Event für Beginn, Ort und Tickets; ähnliche Orte sind keine bestätigten Veranstaltungen."],
  },
  "queer-events-this-week": {
    en: ["LGBTQ+ events this week", "Browse dated events for this week and check the displayed date range. Open an event to confirm the programme, location and booking information."],
    es: ["Eventos LGBTQ+ esta semana", "Explora eventos fechados para esta semana y comprueba el intervalo mostrado. Abre cada evento para confirmar programa, ubicación e información de reserva."],
    de: ["LGBTQ+ Events diese Woche", "Entdecke datierte Events für diese Woche und beachte den angezeigten Zeitraum. Öffne ein Event für Programm, Veranstaltungsort und Buchungshinweise."],
  },
  "drag-shows-tonight": {
    en: ["Drag shows tonight", "Look for drag performances with a published date for tonight. Confirm show times and tickets on the event page; a venue listing alone does not confirm a performance."],
    es: ["Shows drag esta noche", "Busca actuaciones drag con fecha publicada para esta noche. Confirma horario y entradas en el evento; una ficha del local no confirma por sí sola una actuación."],
    de: ["Drag-Shows heute Abend", "Suche Drag-Auftritte mit veröffentlichtem Datum für heute Abend. Prüfe Zeiten und Tickets im Event; ein Ortseintrag allein bestätigt keine Aufführung."],
  },
  "queer-techno-clubs": {
    en: ["Queer techno clubs", "Find clubs and programmes with a documented techno or electronic music focus. Compare music, entry expectations and the actual event line-up before choosing a night."],
    es: ["Clubs techno queer", "Encuentra clubs y programación con enfoque documentado en techno o electrónica. Compara música, condiciones de entrada y cartel del evento antes de elegir una noche."],
    de: ["Queere Techno-Clubs", "Finde Clubs und Programme mit belegtem Techno- oder Elektronikschwerpunkt. Vergleiche Musik, Einlasshinweise und das konkrete Line-up für deinen Abend."],
  },
  "underground-queer-nightlife": {
    en: ["Alternative queer nightlife", "Explore alternative venues and independent programmes where that focus is documented. Check the specific music, organiser and entry details rather than relying on a label."],
    es: ["Vida nocturna queer alternativa", "Explora lugares y programación independiente con ese enfoque documentado. Comprueba música, organización y entrada del evento en lugar de depender de una etiqueta."],
    de: ["Alternatives queeres Nachtleben", "Entdecke alternative Orte und unabhängige Programme mit belegtem Schwerpunkt. Prüfe Musik, Veranstalter und Einlass, statt dich nur auf ein Etikett zu verlassen."],
  },
  "queer-rooftop-bars": {
    en: ["Queer-friendly rooftop bars", "Compare listed rooftops and terraces with relevant queer context. Check whether the outdoor area is open, along with reservations, opening hours and access conditions."],
    es: ["Rooftops queer-friendly", "Compara azoteas y terrazas con contexto queer relevante. Confirma la apertura de la zona exterior, reservas, horarios y condiciones de acceso."],
    de: ["Queerfreundliche Rooftop-Bars", "Vergleiche Dachbars und Terrassen mit relevantem queerem Kontext. Prüfe Außenbereich, Reservierung, Öffnungszeiten und Zugang vor deinem Besuch."],
  },
  "queer-friendly-coworking": {
    en: ["LGBTQ-friendly coworking", "Find listed workspaces and daytime options with relevant inclusion information. Check work facilities, access conditions and booking directly with the space."],
    es: ["Coworking LGBTQ-friendly", "Encuentra espacios de trabajo y opciones diurnas con información de inclusión relevante. Confirma instalaciones, acceso y reservas directamente con el espacio."],
    de: ["LGBTQ-freundliches Coworking", "Finde Arbeitsplätze und Tagesangebote mit relevanten Inklusionshinweisen. Kläre Ausstattung, Zugang und Buchung direkt mit dem jeweiligen Anbieter."],
  },
  "queer-travel-safety": {
    en: ["LGBTQ+ travel safety advice", "Read local travel context, practical precautions and available sources. Conditions can change; combine this guide with current official advice and your own circumstances."],
    es: ["Consejos de seguridad para viajeros LGBTQ+", "Consulta contexto local, precauciones prácticas y fuentes disponibles. Las condiciones cambian: combina esta guía con avisos oficiales actuales y tu situación personal."],
    de: ["LGBTQ+ Reisesicherheit", "Lies lokalen Reisekontext, praktische Vorsichtsmaßnahmen und verfügbare Quellen. Beziehe aktuelle offizielle Hinweise und deine persönlichen Umstände ein."],
  },
  "queer-safe-areas": {
    en: ["LGBTQ+ neighbourhoods", "Understand the listed neighbourhoods and their practical travel context. A visible queer scene does not guarantee safety; check transport, timing and current local advice."],
    es: ["Barrios LGBTQ+", "Conoce los barrios citados y su contexto práctico. Una escena queer visible no garantiza seguridad: comprueba transporte, horarios y recomendaciones locales actuales."],
    de: ["LGBTQ+ Viertel", "Lerne die genannten Viertel und ihren praktischen Reisekontext kennen. Eine sichtbare queere Szene garantiert keine Sicherheit; prüfe Wege, Zeiten und aktuelle Hinweise."],
  },
  "safest-queer-bars": {
    en: ["Queer bars: entry & inclusion", "Compare documented entry rules, inclusion information and practical visiting context. No bar is guaranteed safe; read the sources and recent information before going."],
    es: ["Bares queer: acceso e inclusión", "Compara normas de entrada documentadas, información de inclusión y contexto práctico. Ningún bar tiene seguridad garantizada; consulta fuentes e información reciente."],
    de: ["Queere Bars: Einlass und Inklusion", "Vergleiche belegte Einlassregeln, Inklusionshinweise und Besuchskontext. Keine Bar ist garantiert sicher; lies Quellen und aktuelle Informationen vor dem Besuch."],
  },
};

export function categoryIntentCopy(topic, locale = "en") {
  const value = copy[topic]?.[locale];
  return value ? { title: value[0], summary: value[1] } : null;
}
