const copy = {
  "en": {
    "title": "Find the room that fits your plans",
    "hint": "Choose your dates on Booking.com to compare available rooms and current prices.",
    "hotelAction": "See room prices",
    "details": "View hotel details",
    "partner": "On Booking.com",
    "disclosure": "Booking through this link supports Queer Atlas. We may earn a commission at no extra cost to you.",
    "aboutHotel": "The stay",
    "stay": "YOUR STAY"
  },
  "es": {
    "title": "Encuentra la habitación para tus planes",
    "hint": "Elige tus fechas en Booking.com para comparar habitaciones disponibles y precios actuales.",
    "hotelAction": "Ver precios de habitaciones",
    "details": "Ver detalles del hotel",
    "partner": "En Booking.com",
    "disclosure": "Reservar con este enlace ayuda a Queer Atlas. Podemos recibir una comisión sin coste adicional para ti.",
    "aboutHotel": "La estancia",
    "stay": "TU ESTANCIA"
  },
  "fr": {
    "title": "Trouvez la chambre adaptée à vos projets",
    "hint": "Choisissez vos dates sur Booking.com pour comparer les chambres disponibles et les tarifs actuels.",
    "hotelAction": "Voir les tarifs des chambres",
    "details": "Voir les détails de l’hôtel",
    "partner": "Sur Booking.com",
    "disclosure": "Réserver avec ce lien soutient Queer Atlas. Nous pouvons percevoir une commission sans frais supplémentaires pour vous.",
    "aboutHotel": "Le séjour",
    "stay": "VOTRE SÉJOUR"
  },
  "de": {
    "title": "Finde das Zimmer für deine Pläne",
    "hint": "Wähle deine Reisedaten auf Booking.com und vergleiche verfügbare Zimmer und aktuelle Preise.",
    "hotelAction": "Zimmerpreise ansehen",
    "details": "Hoteldetails ansehen",
    "partner": "Auf Booking.com",
    "disclosure": "Eine Buchung über diesen Link unterstützt Queer Atlas. Wir können eine Provision erhalten, ohne zusätzliche Kosten für dich.",
    "aboutHotel": "Der Aufenthalt",
    "stay": "DEIN AUFENTHALT"
  },
  "pt": {
    "title": "Encontre o quarto para os seus planos",
    "hint": "Escolha as datas na Booking.com para comparar quartos disponíveis e preços atuais.",
    "hotelAction": "Ver preços dos quartos",
    "details": "Ver detalhes do hotel",
    "partner": "Na Booking.com",
    "disclosure": "Reservar através deste link apoia o Queer Atlas. Podemos receber uma comissão sem custos adicionais para si.",
    "aboutHotel": "A estadia",
    "stay": "A SUA ESTADIA"
  }
};

export function hotelBookingCopy(locale) { return copy[locale] || copy.en; }
