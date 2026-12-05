const copy = {
  en: {
    title: "Discover your Queer Atlas",
    description: "Keep your discoveries, find your people and explore more of queer life.",
    atlas: { name: "My Atlas", tagline: "Keep your favourites close", description: "Save places you want to explore, follow your favourite cities and add events to your personal calendar. Pick up where you left off whenever you return.", action: "Explore My Atlas" },
    community: { name: "Community", tagline: "Find your people", description: "Meet other members, make friends and join conversations in city and event rooms. Ask a local question or share something worth knowing.", action: "Explore the community" },
    dictionary: { name: "Queer Dictionary", tagline: "Find the words", description: "Explore words used across LGBTQ+ communities, from identities and pronouns to expressions you might encounter. Understand more, at your own pace.", action: "Explore the dictionary" },
    collections: { name: "Atlas Collections", tagline: "A different way to discover", description: "Explore editorial selections of places and experiences grouped around a theme. Find inspiration beyond your usual searches and open the places that catch your eye.", action: "Explore collections" },
  },
  es: {
    title: "Descubre tu Queer Atlas", description: "Guarda tus descubrimientos, encuentra a tu gente y explora más de la vida queer.",
    atlas: { name: "Mi Atlas", tagline: "Tus favoritos, siempre a mano", description: "Guarda lugares que quieras explorar, sigue tus ciudades favoritas y añade eventos a tu calendario personal. Retoma tus descubrimientos cada vez que vuelvas.", action: "Explorar Mi Atlas" },
    community: { name: "Comunidad", tagline: "Encuentra a tu gente", description: "Conoce a otros miembros, haz amistades y participa en salas de ciudades y eventos. Pregunta algo a la comunidad local o comparte un buen consejo.", action: "Explorar la comunidad" },
    dictionary: { name: "Diccionario queer", tagline: "Encuentra las palabras", description: "Explora el vocabulario de las comunidades LGBTQ+, desde identidades y pronombres hasta expresiones que puedes encontrar. Aprende a tu ritmo.", action: "Explorar el diccionario" },
    collections: { name: "Colecciones Atlas", tagline: "Otra forma de descubrir", description: "Explora selecciones editoriales de lugares y experiencias reunidos por temas. Encuentra inspiración más allá de tus búsquedas habituales y descubre los lugares que te llamen la atención.", action: "Explorar las colecciones" },
  },
  fr: {
    title: "Découvrez votre Queer Atlas", description: "Gardez vos découvertes, rencontrez votre communauté et explorez la vie queer.",
    atlas: { name: "Mon Atlas", tagline: "Vos favoris à portée de main", description: "Enregistrez les lieux à découvrir, suivez vos villes préférées et ajoutez des événements à votre calendrier personnel. Retrouvez vos découvertes à chaque visite.", action: "Explorer Mon Atlas" },
    community: { name: "Communauté", tagline: "Faites des rencontres", description: "Rencontrez d’autres membres, nouez des amitiés et échangez dans les salons de villes et d’événements. Posez une question locale ou partagez un conseil utile.", action: "Explorer la communauté" },
    dictionary: { name: "Dictionnaire queer", tagline: "Trouvez les mots", description: "Explorez le vocabulaire des communautés LGBTQ+, des identités et pronoms aux expressions que vous pourriez rencontrer. Apprenez à votre rythme.", action: "Explorer le dictionnaire" },
    collections: { name: "Collections Atlas", tagline: "Une autre façon de découvrir", description: "Explorez des sélections éditoriales de lieux et d’expériences réunis autour d’un thème. Sortez de vos recherches habituelles et découvrez les lieux qui vous inspirent.", action: "Explorer les collections" },
  },
  de: {
    title: "Entdecke deinen Queer Atlas", description: "Bewahre deine Entdeckungen, lerne Menschen kennen und erkunde queeres Leben.",
    atlas: { name: "Mein Atlas", tagline: "Deine Favoriten griffbereit", description: "Speichere Orte, folge deinen Lieblingsstädten und füge Events deinem persönlichen Kalender hinzu. Mach bei deinem nächsten Besuch dort weiter, wo du aufgehört hast.", action: "Mein Atlas entdecken" },
    community: { name: "Community", tagline: "Finde deine Leute", description: "Lerne andere Mitglieder kennen, schließe Freundschaften und tausche dich in Stadt- und Event-Räumen aus. Stelle eine Frage vor Ort oder teile einen hilfreichen Tipp.", action: "Community entdecken" },
    dictionary: { name: "Queeres Wörterbuch", tagline: "Finde die Worte", description: "Entdecke Begriffe aus LGBTQ+-Communitys: von Identitäten und Pronomen bis zu Ausdrücken, die dir begegnen könnten. Lerne in deinem eigenen Tempo.", action: "Wörterbuch entdecken" },
    collections: { name: "Atlas-Kollektionen", tagline: "Anders auf Entdeckung gehen", description: "Erkunde redaktionell ausgewählte Orte und Erlebnisse zu einem Thema. Lass dich abseits deiner üblichen Suche inspirieren und öffne die Orte, die dich neugierig machen.", action: "Kollektionen entdecken" },
  },
  pt: {
    title: "Descubra o seu Queer Atlas", description: "Guarde as suas descobertas, encontre a sua comunidade e explore a vida queer.",
    atlas: { name: "O meu Atlas", tagline: "Os seus favoritos por perto", description: "Guarde lugares que quer explorar, siga as suas cidades favoritas e adicione eventos ao seu calendário pessoal. Retome as suas descobertas sempre que voltar.", action: "Explorar o meu Atlas" },
    community: { name: "Comunidade", tagline: "Encontre a sua gente", description: "Conheça outros membros, faça amizades e participe em conversas nas salas de cidades e eventos. Faça uma pergunta local ou partilhe uma dica útil.", action: "Explorar a comunidade" },
    dictionary: { name: "Dicionário queer", tagline: "Encontre as palavras", description: "Explore palavras usadas nas comunidades LGBTQ+, desde identidades e pronomes até expressões que poderá encontrar. Aprenda ao seu ritmo.", action: "Explorar o dicionário" },
    collections: { name: "Coleções Atlas", tagline: "Outra forma de descobrir", description: "Explore seleções editoriais de lugares e experiências reunidos por tema. Encontre inspiração para além das pesquisas habituais e descubra os lugares que lhe despertam interesse.", action: "Explorar as coleções" },
  },
};

export function getHomeAtlasFeaturesCopy(locale) {
  return copy[locale] || copy.en;
}
