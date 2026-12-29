// Birmingham, UK. Editorial research checked 29 December 2026.
export const BIRMINGHAM_CORE = {
  center: [-1.9027, 52.4797], title: "Queer Birmingham", country: "United Kingdom", countryCode: "GB", timezone: "Europe/London", vibe: "warm",
};

const guide = (titles, texts) => texts.map((text, i) => ({ title: titles[i], text, extra: "" }));
const hero = (hook, status, crowd, intro) => ({ hook, status, crowd, intro });

export const BIRMINGHAM_COPY = {
  en: {
    metaDescription: "Explore queer Birmingham: Hurst Street’s Gay Village, Southside culture, practical travel tips and Booking.com experiences for your city break.",
    hero: hero("Canal-side afternoons, Southside cabaret and a dance floor worth staying up for.", "Hurst Street anchors the Gay Village; Birmingham LGBT adds year-round community life.", "Choose between pub conversation, drag, club nights and community gatherings.", "Start around Hurst Street and Bromsgrove Street, where the Gay Village meets Chinatown and the Hippodrome. Stay for cabaret or choose a club night, then give tomorrow to the canals and Jewellery Quarter. Birmingham works as a city break with queer life at its centre, rather than a weekend built around Pride alone."),
    guide: guide(["About", "Districts", "Safety", "Nightlife", "Cost"], [
      "Birmingham puts its queer village beside theatre, Chinatown restaurants and reminders of its industrial past. Hurst Street is the clearest starting point, but there is more to a visit than bar-hopping: SHOUT brings queer arts into the picture, while Birmingham LGBT runs community activities and support services from its centre at 151 Hurst Street.",
      "Base yourself near Southside for the Gay Village, or choose the centre for rail connections and daytime exploring. New Street and Moor Street are different stations: check your ticket before setting off. From the airport, use the Air-Rail Link to Birmingham International, then a train towards New Street; check service updates. The Jewellery Quarter and Brindleyplace make separate daytime stops.",
      "A visible queer district does not guarantee every journey or doorway feels the same. Check event admission rules, keep your phone charged and plan your route home before the night gets late. Canal towpaths make a different journey after dark; use a well-lit street route when that suits you better. Check step-free access directly with venues rather than assuming it.",
      "Use Hurst Street and the streets around it to choose your pace: a pub, drag or cabaret, then a club if the programme appeals. The Nightingale, The Village Inn and The Fox are useful names to research in the current listings. Birmingham Pride and SHOUT add festival and cultural dates; consult organisers for the actual edition, ticket conditions and venue.",
      "Budget in pounds sterling and compare the total stay, including transport home, rather than the room price alone. Check accommodation around Pride, major concerts and NEC events before committing. Some community activities are free; clubs and attractions have their own ticket conditions. Cadbury World is in Bournville, so allow travel time rather than treating it as a city-centre stop.",
    ]),
  },
  es: {
    metaDescription: "Descubre el Birmingham queer: Gay Village en Hurst Street, cultura en Southside, consejos prácticos y experiencias de Booking.com para tu escapada.",
    hero: hero("Tardes junto al canal, cabaret en Southside y una pista por la que merece la pena trasnochar.", "Hurst Street articula el Gay Village; Birmingham LGBT mantiene activa la vida comunitaria todo el año.", "Elige entre conversación de pub, drag, fiestas y encuentros comunitarios.", "Empieza por Hurst Street y Bromsgrove Street, donde el Gay Village se encuentra con Chinatown y el Hippodrome. Quédate al cabaret o elige una fiesta y reserva el día siguiente para los canales y el Jewellery Quarter. Birmingham permite una escapada con vida queer más allá del fin de semana del Orgullo."),
    guide: guide(["Panorama", "Barrios", "Seguridad", "Vida nocturna", "Coste"], [
      "El barrio queer de Birmingham comparte entorno con teatros, restaurantes de Chinatown y huellas de su pasado industrial. Hurst Street es el punto de partida más claro. SHOUT aporta programación artística queer, mientras Birmingham LGBT organiza actividades y ofrece apoyo desde su centro en el 151 de Hurst Street.",
      "Southside facilita salir por el Gay Village; el centro resulta práctico para llegar en tren y explorar de día. New Street y Moor Street son estaciones distintas: comprueba tu billete. Desde el aeropuerto, toma el Air-Rail Link hasta Birmingham International y después un tren hacia New Street; consulta las incidencias. Dedica otra salida al Jewellery Quarter y Brindleyplace.",
      "La visibilidad queer del barrio no garantiza la misma experiencia en cada trayecto o local. Consulta las condiciones de entrada, guarda batería y decide cómo volver antes de salir. De noche, considera las calles iluminadas como alternativa a los caminos junto al canal. Confirma directamente los accesos sin escalones de cada espacio.",
      "En Hurst Street y sus alrededores puedes empezar con un pub, seguir con drag o cabaret y elegir después una fiesta según el programa. The Nightingale, The Village Inn y The Fox son nombres que consultar en los listados actuales. Birmingham Pride y SHOUT suman festivales y cultura; confirma cada edición, recinto y entrada con su organizador.",
      "Calcula el presupuesto en libras y compara el coste completo, incluido el regreso nocturno. Revisa alojamiento en fechas de Pride, conciertos y grandes eventos del NEC. Algunas actividades comunitarias son gratuitas; los clubes y atracciones tienen condiciones propias. Cadbury World está en Bournville: reserva tiempo para desplazarte, no lo sitúes en pleno centro.",
    ]),
  },
  fr: {
    metaDescription: "Découvrez Birmingham queer : Gay Village de Hurst Street, culture à Southside, conseils pratiques et expériences Booking.com pour votre séjour.",
    hero: hero("Après-midi au bord du canal, cabaret à Southside et piste de danse pour prolonger la nuit.", "Hurst Street ancre le Gay Village ; Birmingham LGBT anime aussi la vie communautaire toute l’année.", "Choisissez entre pub, drag, soirée club et rencontre communautaire.", "Commencez autour de Hurst Street et Bromsgrove Street, à la rencontre du Gay Village, de Chinatown et du Hippodrome. Cabaret ou soirée club : choisissez votre rythme, puis gardez le lendemain pour les canaux et le Jewellery Quarter. La vie queer de Birmingham dépasse largement le seul week-end de Pride."),
    guide: guide(["Panorama", "Quartiers", "Sécurité", "Vie nocturne", "Budget"], [
      "À Birmingham, le quartier queer côtoie les théâtres, les restaurants de Chinatown et les traces du passé industriel. Hurst Street est le point de départ le plus évident. SHOUT propose des arts queer, tandis que Birmingham LGBT organise des activités et des services de soutien dans son centre au 151 Hurst Street.",
      "Southside facilite les sorties dans le Gay Village ; le centre est pratique pour les trains et les visites. New Street et Moor Street sont deux gares distinctes : vérifiez votre billet. Depuis l’aéroport, prenez l’Air-Rail Link vers Birmingham International, puis un train vers New Street ; consultez les perturbations. Prévoyez aussi une visite du Jewellery Quarter et de Brindleyplace.",
      "La visibilité queer du quartier ne garantit pas la même expérience à chaque porte ou sur chaque trajet. Vérifiez les règles d’admission, gardez de la batterie et prévoyez le retour. Le soir, une rue éclairée peut être préférable au chemin de halage. Confirmez directement l’accès sans marches auprès des établissements.",
      "Autour de Hurst Street, commencez par un pub, du drag ou du cabaret, puis choisissez une soirée club selon le programme. The Nightingale, The Village Inn et The Fox sont des noms à rechercher dans les annonces actuelles. Birmingham Pride et SHOUT ajoutent festivals et culture : vérifiez l’édition, le lieu et la billetterie auprès des organisateurs.",
      "Prévoyez un budget en livres sterling, retour nocturne compris. Comparez les hébergements lors de Pride, des grands concerts et des événements du NEC. Certaines activités communautaires sont gratuites ; clubs et attractions appliquent leurs propres conditions. Cadbury World se trouve à Bournville : gardez du temps pour le trajet plutôt que de le considérer comme une visite du centre.",
    ]),
  },
  de: {
    metaDescription: "Entdecke das queere Birmingham: Gay Village an der Hurst Street, Kultur in Southside, praktische Reisetipps und Erlebnisse auf Booking.com.",
    hero: hero("Nachmittage am Kanal, Cabaret in Southside und eine Tanzfläche für die lange Nacht.", "Hurst Street bildet den Kern des Gay Village; Birmingham LGBT ergänzt ganzjähriges Community-Leben.", "Wähle zwischen Pubgespräch, Drag, Clubnacht und Community-Treffen.", "Starte rund um Hurst Street und Bromsgrove Street, wo das Gay Village auf Chinatown und das Hippodrome trifft. Bleib beim Cabaret oder wähle eine Clubnacht; morgen warten Kanäle und Jewellery Quarter. Birmingham bietet einen queeren Städtetrip auch jenseits des Pride-Wochenendes."),
    guide: guide(["Überblick", "Viertel", "Sicherheit", "Nachtleben", "Kosten"], [
      "Birminghams queeres Viertel liegt neben Theatern, den Restaurants von Chinatown und Spuren der Industriegeschichte. Hurst Street ist der einfachste Einstieg. SHOUT bringt queere Kunst ins Programm; Birmingham LGBT bietet Community-Aktivitäten und Unterstützung im Zentrum an der Hurst Street 151.",
      "Southside ist praktisch für das Gay Village, das Zentrum für Bahnanschlüsse und Tagesausflüge. New Street und Moor Street sind unterschiedliche Bahnhöfe: Prüfe dein Ticket. Vom Flughafen geht es mit dem Air-Rail Link nach Birmingham International und weiter per Zug Richtung New Street; beachte Störungen. Plane Jewellery Quarter und Brindleyplace als eigene Tagesstopps.",
      "Ein sichtbar queeres Viertel garantiert nicht überall dieselbe Erfahrung. Prüfe Einlassregeln, halte dein Handy geladen und plane den Heimweg. Kanalwege wirken nachts anders; nimm eine beleuchtete Straße, wenn sie besser zu deiner Situation passt. Frage barrierefreie Zugänge direkt beim jeweiligen Ort nach.",
      "Rund um Hurst Street kannst du mit einem Pub, Drag oder Cabaret beginnen und danach anhand des Programms eine Clubnacht wählen. The Nightingale, The Village Inn und The Fox sind Namen für deine aktuelle Recherche. Birmingham Pride und SHOUT ergänzen Festivals und Kultur; prüfe Ausgabe, Veranstaltungsort und Ticketbedingungen bei den Veranstaltern.",
      "Rechne in britischen Pfund und vergleiche den Gesamtpreis inklusive nächtlicher Rückfahrt. Prüfe Unterkünfte rund um Pride, große Konzerte und NEC-Veranstaltungen frühzeitig. Manche Community-Angebote sind kostenlos; Clubs und Attraktionen haben eigene Bedingungen. Cadbury World liegt in Bournville: Plane die Anfahrt ein, statt es als Innenstadtstopp zu behandeln.",
    ]),
  },
  pt: {
    metaDescription: "Descubra Birmingham queer: Gay Village em Hurst Street, cultura em Southside, dicas práticas e experiências Booking.com para a sua visita.",
    hero: hero("Tardes junto ao canal, cabaré em Southside e uma pista que convida a prolongar a noite.", "Hurst Street é o centro do Gay Village; Birmingham LGBT mantém a vida comunitária ativa todo o ano.", "Escolha entre conversa no pub, drag, festas e encontros comunitários.", "Comece em Hurst Street e Bromsgrove Street, onde o Gay Village encontra Chinatown e o Hippodrome. Fique para o cabaré ou escolha uma festa, deixando os canais e o Jewellery Quarter para o dia seguinte. Birmingham permite uma escapadinha queer muito além do fim de semana do Pride."),
    guide: guide(["Panorama", "Bairros", "Segurança", "Vida noturna", "Orçamento"], [
      "Em Birmingham, o bairro queer fica perto de teatros, restaurantes de Chinatown e vestígios do passado industrial. Hurst Street é o ponto de partida mais evidente. SHOUT apresenta programação artística queer, enquanto Birmingham LGBT organiza atividades e apoio no seu centro em 151 Hurst Street.",
      "Southside facilita as saídas pelo Gay Village; o centro é prático para os comboios e as visitas diurnas. New Street e Moor Street são estações diferentes: confirme o bilhete. Do aeroporto, use o Air-Rail Link até Birmingham International e depois o comboio para New Street; consulte alterações ao serviço. Reserve também tempo para o Jewellery Quarter e Brindleyplace.",
      "A visibilidade queer do bairro não garante a mesma experiência em todos os locais ou percursos. Confirme as regras de entrada, mantenha bateria no telemóvel e planeie o regresso. À noite, considere uma rua iluminada como alternativa ao caminho junto ao canal. Verifique diretamente com cada espaço os acessos sem degraus.",
      "Em Hurst Street e arredores, comece por um pub, drag ou cabaré e escolha uma festa conforme o programa. The Nightingale, The Village Inn e The Fox são referências a procurar nos anúncios atuais. Birmingham Pride e SHOUT acrescentam festivais e cultura; confirme a edição, o local e os bilhetes com os organizadores.",
      "Faça as contas em libras, incluindo o transporte de regresso. Compare alojamento durante o Pride, grandes concertos e eventos do NEC. Algumas atividades comunitárias são gratuitas; os clubes e as atrações têm condições próprias. Cadbury World fica em Bournville: conte com o tempo de deslocação, em vez de o tratar como uma visita no centro.",
    ]),
  },
};

export const BIRMINGHAM_RESEARCH = {
  checkedAt: "2026-12-29",
  sources: [
    { label: "Visit Birmingham — Gay Village and Southside", url: "https://visitbirmingham.com/inspire-me/areas/gay-village/" },
    { label: "VisitBritain — LGBTQIA+ Birmingham", url: "https://www.visitbritain.com/en/things-to-do/lgbtqia-guide-birmingham" },
    { label: "Birmingham Pride — local LGBTQ+ venues", url: "https://birminghampride.com/lgbtq-venues-2/" },
    { label: "Birmingham LGBT — current community centre", url: "https://blgbt.org/birminghamlgbtlaunchparty/" },
    { label: "Birmingham Airport — rail connections and service updates", url: "https://www.birminghamairport.co.uk/transport-links/by-train/" },
    { label: "National Trust — Birmingham Back to Backs booking", url: "https://www.nationaltrust.org.uk/visit/birmingham-west-midlands/birmingham-back-to-backs/booking-your-visit-to-birmingham-back-to-backs" },
  ],
};
