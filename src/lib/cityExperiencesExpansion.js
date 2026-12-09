import { ADDITIONAL_CITY_EXPERIENCES, ADDITIONAL_SIGHTSEEING_BUSES } from "./cityExperiencesAdditional.js";
import { BATCH_THREE_CITY_EXPERIENCES, BATCH_THREE_SIGHTSEEING_BUSES } from "./cityExperiencesBatchThree.js";
import { BATCH_FOUR_CITY_EXPERIENCES, BATCH_FOUR_SIGHTSEEING_BUSES } from "./cityExperiencesBatchFour.js";
import { BATCH_FIVE_CITY_EXPERIENCES, BATCH_FIVE_SIGHTSEEING_BUSES } from "./cityExperiencesBatchFive.js";
import { USA_BATCH_ONE_EXPERIENCES, USA_BATCH_ONE_BUSES } from "./cityExperiencesUsaOne.js";
import { USA_BATCH_TWO_EXPERIENCES, USA_BATCH_TWO_BUSES } from "./cityExperiencesUsaTwo.js";
import { USA_BATCH_THREE_EXPERIENCES } from "./cityExperiencesUsaThree.js";
import { SPAIN_CITY_EXPERIENCES, SPAIN_SIGHTSEEING_BUSES } from "./cityExperiencesSpain.js";
import { UK_CITY_EXPERIENCES, UK_SIGHTSEEING_BUSES } from "./cityExperiencesUk.js";
import { CANADA_CITY_EXPERIENCES, CANADA_SIGHTSEEING_BUSES } from "./cityExperiencesCanada.js";
import { FRANCE_CITY_EXPERIENCES, FRANCE_SIGHTSEEING_BUSES } from "./cityExperiencesFrance.js";
import { ITALY_CITY_EXPERIENCES, ITALY_SIGHTSEEING_BUSES } from "./cityExperiencesItaly.js";
import { EUROPE_TWO_CITY_EXPERIENCES, EUROPE_TWO_SIGHTSEEING_BUSES } from "./cityExperiencesEuropeTwo.js";
import { TOKYO_CITY_EXPERIENCES, TOKYO_SIGHTSEEING_BUSES } from "./cityExperiencesTokyo.js";

// Verified editorial selection, not an absolute popularity ranking. Research snapshot: 2026-12-05.
export const EXPANDED_CITY_EXPERIENCES = {
  ...ADDITIONAL_CITY_EXPERIENCES,
  ...BATCH_THREE_CITY_EXPERIENCES,
  ...BATCH_FOUR_CITY_EXPERIENCES,
  ...BATCH_FIVE_CITY_EXPERIENCES,
  ...USA_BATCH_ONE_EXPERIENCES,
  ...USA_BATCH_TWO_EXPERIENCES,
  ...USA_BATCH_THREE_EXPERIENCES,
  ...SPAIN_CITY_EXPERIENCES,
  ...UK_CITY_EXPERIENCES,
  ...CANADA_CITY_EXPERIENCES,
  ...FRANCE_CITY_EXPERIENCES,
  ...ITALY_CITY_EXPERIENCES,
  ...EUROPE_TWO_CITY_EXPERIENCES,
  ...TOKYO_CITY_EXPERIENCES,
  "paris": [
    {
      "id": "louvre",
      "category": "art",
      "bookingUrl": "https://www.booking.com/attractions/fr/prcon8l4d4vy-priority-admission-to-the-louvre-museum.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRCOn8l4D4vy: Admission to the Louvre Museum; 1974 reviews at review",
      "active": true
    },
    {
      "id": "eiffel-tower",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/fr/pr6gvwko8pgo-paris-eiffel-tower-summit-access-by-lift-with-local-guide.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com product page",
      "active": true
    },
    {
      "id": "seine-cruise",
      "category": "sightseeing",
      "bookingUrl": "https://www.booking.com/attractions/fr/pre4ksvwxdrd-seine-river-sightseeing-cruise.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRe4kSVWXdrD: Paris Seine River Sightseeing Cruise with Commentary by Bateaux Parisiens; 6011 reviews at review",
      "active": true
    },
    {
      "id": "orsay",
      "category": "art",
      "bookingUrl": "https://www.booking.com/attractions/fr/prf8k7u6zclm-musee-dorsay-admission.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRf8k7U6zClM: Musée d'Orsay Admission; 3955 reviews at review",
      "active": true
    }
  ],
  "london": [
    {
      "id": "london-eye",
      "category": "sightseeing",
      "bookingUrl": "https://www.booking.com/attractions/gb/prfuy8pijecu-admission-to-the-london-eye-with-4d-cinema-experience.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRFuY8PijECU: Admission to the London Eye; 6309 reviews at review",
      "active": true
    },
    {
      "id": "tower-london",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/gb/prlu50s9sm8g-tower-of-london-tickets.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRLu50S9Sm8g: Tower of London Tickets; 338 reviews at review",
      "active": true
    },
    {
      "id": "tussauds-london",
      "category": "art",
      "bookingUrl": "https://www.booking.com/attractions/gb/pruhv2zeghcw-admission-to-madame-tussauds-london.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRuhv2zEGHCW: Admission to Madame Tussauds London; 4202 reviews at review",
      "active": true
    },
    {
      "id": "westminster",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/gb/prljm2bxfvqy-westminster-abbey-tickets.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRLJM2BXFVQy: Westminster Abbey Tickets; 1070 reviews at review",
      "active": true
    }
  ],
  "berlin": [
    {
      "id": "tv-tower",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/de/prz65ilwazkw-berlin-tv-tower-observation-deck.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRZ65iLWazkW: Berlin TV Tower Observation Deck; 648 reviews at review",
      "active": true
    },
    {
      "id": "spree-cruise",
      "category": "sightseeing",
      "bookingUrl": "https://www.booking.com/attractions/de/pravei2rvews-river-cruise-with-tour-guide-in-berlin-hadynski.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRAVEI2rvEWs: Berlin: 1h Cruise – Heated Boat, Bilingual Live Guide (DE/EN)); 2709 reviews at review",
      "active": true
    },
    {
      "id": "ddr-museum",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/de/prnglts2nebt-ddr-museum-ticket.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRNGLts2nEBT: DDR Museum Berlin Admission Ticket; 386 reviews at review",
      "active": true
    },
    {
      "id": "berlin-history",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/de/prwkuupcnc2p-berlin-third-reich-and-cold-war-2-hour-walking-tour.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRwKuUPcnc2P: Berlin's Best: 2 Hour Walking Tour Third Reich and the Cold War; 2741 reviews at review",
      "active": true
    }
  ],
  "lisbon": [
    {
      "id": "oceanario",
      "category": "art",
      "bookingUrl": "https://www.booking.com/attractions/pt/pr4z1zrjq9hl-skip-the-queue-tickets-into-the-lisbon-oceanarium.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PR4z1zRjQ9hl: Tickets into The Lisbon Oceanarium; 4200 reviews at review",
      "active": true
    },
    {
      "id": "fado",
      "category": "art",
      "bookingUrl": "https://www.booking.com/attractions/pt/prng9tml25cg-intimate-live-fado-show-in-lisbon-with-port-wine-best-value.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRng9tML25Cg: Traditional Fado & Port Wine in the Heart of Historic Lisbon; 2149 reviews at review",
      "active": true
    },
    {
      "id": "jeronimos",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/pt/prqod9hgxpye-jeronimos-monastery-admission.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRQOd9hgxPyE: Jerónimos Monastery Admission; 119 reviews at review",
      "active": true
    },
    {
      "id": "sintra",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/pt/prz43kkcskfh-lisbon-sintra-regaleira-pena-and-cascais-with-all-tickets.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRz43KKcsKfh: Lisbon: Sintra, Regaleira, Pena, Cabo Roca All Tickets Included; 2033 reviews at review",
      "active": true
    }
  ],
  "san_francisco": [
    {
      "id": "alcatraz",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/us/pr3ccexnmhyi-alcatraz-island-tour-and-san-francisco-bay-ferry-cruise.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PR3Ccexnmhyi: Alcatraz Visit with Night Option and SF Bay Cruise; 465 reviews at review",
      "active": true
    },
    {
      "id": "sf-bay",
      "category": "sightseeing",
      "bookingUrl": "https://www.booking.com/attractions/us/prgzjsw1ckod-cruise-of-san-francisco-bay-with-an-audio-guide.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRgzjsw1cKoD: Cruise of San Francisco Bay with an Audio Guide; 436 reviews at review",
      "active": true
    },
    {
      "id": "muir-woods",
      "category": "sightseeing",
      "bookingUrl": "https://www.booking.com/attractions/us/prgpjjasj6x6-small-group-muir-woods-and-sausalito-tour.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRGpJJASj6X6: Muir Woods and Sausalito Small Group Tour; 656 reviews at review",
      "active": true
    },
    {
      "id": "academy-sciences",
      "category": "art",
      "bookingUrl": "https://www.booking.com/attractions/us/prbjcctmsvas-california-academy-of-sciences-admission-ticket.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRbJCCTmSVAs: California Academy of Sciences Admission Ticket; 50 reviews at review",
      "active": true
    }
  ],
  "rome": [
    {
      "id": "colosseum",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/it/prhbc4c5xiho-colosseum-roman-forum-and-palatine-hill-tour.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRHbc4c5xiHO: Rome: Colosseum, Roman Forum, and Palatine Hill 3-Hour Tour; 2854 reviews at review",
      "active": true
    },
    {
      "id": "vatican",
      "category": "art",
      "bookingUrl": "https://www.booking.com/attractions/it/przbgi7trhec-admission-to-the-vatican-museum-sistine-chapel.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRzbGI7TRhEC: Vatican Museums and Sistine Chapel Skip The Line Entry Ticket; 2857 reviews at review",
      "active": true
    },
    {
      "id": "pantheon",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/it/pryvwa6go1ce-pantheon-fast-track-tickets.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRyvwA6go1CE: Pantheon Admission Ticket with Interactive Audio Guide; 1117 reviews at review",
      "active": true
    },
    {
      "id": "castel-angelo",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/it/prpridyxj3qf-admission-to-castel-santangelo.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com product page",
      "active": true
    }
  ],
  "athens": [
    {
      "id": "acropolis",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/gr/prgmaiqjw7w2-acropolis-of-athens-with-optional-sg-audio-tours.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRGMaIQjW7w2: Acropolis of Athens with optional self-guided audio tours; 3048 reviews at review",
      "active": true
    },
    {
      "id": "acropolis-museum",
      "category": "art",
      "bookingUrl": "https://www.booking.com/attractions/gr/prr6el6fwh6f-admission-to-the-acropolis-museum.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com product page",
      "active": true
    },
    {
      "id": "poseidon",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/gr/prhmi0tpznoe-temple-of-poseidon-and-cape-sounion-sunset-tour-with-audio-guide.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRHMi0Tpznoe: Temple of Poseidon and Cape Sounion Sunset Tour with Audio Guide; 1463 reviews at review",
      "active": true
    },
    {
      "id": "delphi",
      "category": "history",
      "bookingUrl": "https://www.booking.com/attractions/gr/prxycpizer9x-delphi-archaeological-site-tour-from-athens.html",
      "checkedAt": "2026-12-05",
      "source": "Booking.com attractions search PRxYcpiZer9x: Delphi Archaeological Site Tour from Athens; 585 reviews at review",
      "active": true
    }
  ]
};

export const CITY_SIGHTSEEING_BUSES = {
  ...TOKYO_SIGHTSEEING_BUSES,
  ...EUROPE_TWO_SIGHTSEEING_BUSES,
  ...ITALY_SIGHTSEEING_BUSES,
  ...FRANCE_SIGHTSEEING_BUSES,
  ...CANADA_SIGHTSEEING_BUSES,
  ...UK_SIGHTSEEING_BUSES,
  ...SPAIN_SIGHTSEEING_BUSES,
  ...ADDITIONAL_SIGHTSEEING_BUSES,
  ...BATCH_THREE_SIGHTSEEING_BUSES,
  ...BATCH_FOUR_SIGHTSEEING_BUSES,
  ...BATCH_FIVE_SIGHTSEEING_BUSES,
  ...USA_BATCH_ONE_BUSES,
  ...USA_BATCH_TWO_BUSES,
  "new_york": {
    "id": "city-bus",
    "category": "sightseeing",
    "bookingUrl": "https://www.booking.com/attractions/us/prhna5fd7klo-new-york-discover.html",
    "checkedAt": "2026-12-05",
    "source": "Booking.com product page",
    "active": true
  },
  "paris": {
    "id": "city-bus",
    "category": "sightseeing",
    "bookingUrl": "https://www.booking.com/attractions/fr/prod9c8gseg7-paris-discover.html",
    "checkedAt": "2026-12-05",
    "source": "Booking.com attractions search PRoD9c8gSeg7: Big Bus Paris 24-Hour Hop-on, Hop-off Tour; 2416 reviews at review",
    "active": true
  },
  "london": {
    "id": "city-bus",
    "category": "sightseeing",
    "bookingUrl": "https://www.booking.com/attractions/gb/prtmqatjalrm-hop-on-hop-off-bus-tour.html",
    "checkedAt": "2026-12-05",
    "source": "Booking.com attractions search PRtmQaTjalrm: Hop-on, Hop-off Bus Tour; 2428 reviews at review",
    "active": true
  },
  "berlin": {
    "id": "city-bus",
    "category": "sightseeing",
    "bookingUrl": "https://www.booking.com/attractions/de/pri1venr6bht-berlin-discover.html",
    "checkedAt": "2026-12-05",
    "source": "Booking.com attractions search PRi1vENR6bHT: Big Bus Berlin 24-Hour Hop-on, Hop-off Tour with 1 Route; 1080 reviews at review",
    "active": true
  },
  "lisbon": {
    "id": "city-bus",
    "category": "sightseeing",
    "bookingUrl": "https://www.booking.com/attractions/pt/prqtjpugfqfs-hop-on-hop-off-bus-tours-with-tram-combo.html",
    "checkedAt": "2026-12-05",
    "source": "Booking.com product page",
    "active": true
  },
  "san_francisco": {
    "id": "city-bus",
    "category": "sightseeing",
    "bookingUrl": "https://www.booking.com/attractions/us/pr65slazbtac-san-francisco-discover.html",
    "checkedAt": "2026-12-05",
    "source": "Booking.com attractions search PR65slAzbtaC: Big Bus San Francisco 24-hours Hop-on, Hop-off Tour; 430 reviews at review",
    "active": true
  },
  "rome": {
    "id": "city-bus",
    "category": "sightseeing",
    "bookingUrl": "https://www.booking.com/attractions/it/pr9svgbpzvnc-hop-on-hop-off-bus-tour.html",
    "checkedAt": "2026-12-05",
    "source": "Booking.com product page",
    "active": true
  },
  "athens": {
    "id": "city-bus",
    "category": "sightseeing",
    "bookingUrl": "https://www.booking.com/attractions/gr/prhcdoguypjx-hop-on-hop-off-sightseeing-bus-tour.html",
    "checkedAt": "2026-12-05",
    "source": "Booking.com attractions search PRHCDOGUypJX: City Sightseeing Athens, Piraeus & Beach Riviera Hop-On Hop-Off Bus Tours; 1144 reviews at review",
    "active": true
  }
};
