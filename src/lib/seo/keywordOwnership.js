// Search intent ownership. Supporting pages link to the primary owner; synonyms
// are not a reason to create another landing page. See docs/seo-keyword-ownership.md.
export const keywordOwnership = {
  home: { path: "/", ownerPage: "/", primary: "queer atlas", secondary: ["Queer Atlas app", "Queer Atlas city guides"], searchIntent: "brand discovery" },
  gayGuide: { path: "/gay-guide", ownerPage: "/lgbtq-travel-guide", primary: "gay city break planning", secondary: ["gay nightlife trip planning", "gay weekend travel"], searchIntent: "supporting nightlife trip planning" },
  queerGuide: { path: "/queer-guide", ownerPage: "/lgbtq-travel-guide", primary: "queer travel planning", secondary: ["inclusive travel choices", "finding queer places that fit"], searchIntent: "supporting inclusive trip planning" },
  lgbtqGuide: { path: "/lgbtq-travel-guide", ownerPage: "/lgbtq-travel-guide", primary: "lgbtq travel guide", secondary: ["gay travel guide", "queer travel guide", "lgbtq friendly travel"], searchIntent: "general LGBTQ travel planning" },
  compass: { path: "/dictionary", ownerPage: "/dictionary", primary: "queer dictionary", secondary: ["LGBTQ glossary", "queer terminology", "pronouns explained"], searchIntent: "language and identity definitions" },
  cities: { path: "/cities", ownerPage: "/cities", primary: "LGBTQ city guides", secondary: ["gay destinations", "queer city guides", "gay friendly cities"], searchIntent: "choose a destination" },
  events: { path: "/events/calendar", ownerPage: "/events/calendar", primary: "LGBTQ events calendar", secondary: ["gay events", "queer events", "Pride calendar"], searchIntent: "choose date and destination" },
  hotels: { path: "/topics/hotels", ownerPage: "/topics/hotels", primary: "gay hotels", secondary: ["queer accommodation", "LGBTQ-friendly hotels"], searchIntent: "choose a city and compare accommodation" },
  nightlife: { path: "/topics/nightlife", ownerPage: "/topics/nightlife", primary: "queer nightlife", secondary: ["gay nightlife", "LGBTQ nightlife guide"], searchIntent: "choose a city and type of night" },
  safety: { path: "/topics/safety", ownerPage: "/topics/safety", primary: "LGBTQ travel safety advice", secondary: ["queer travel precautions", "gay travel safety tips"], searchIntent: "practical travel advice" },
  riskMap: { path: "/qari", ownerPage: "/qari", primary: "LGBTQ travel risk map", secondary: ["gay travel safety map", "LGBTQ country risk"], searchIntent: "compare country risk context" },
  news: { path: "/now/news", ownerPage: "/now/news", primary: "LGBTQ news", secondary: ["queer news", "gay community news"], searchIntent: "current news" },
  collections: { path: "/now/collections", ownerPage: "/now/collections", primary: "queer travel collections", secondary: ["LGBTQ trip inspiration", "curated queer travel guides"], searchIntent: "choose a theme or travel style" },
};

export function getCityKeywordOwnership(cityName = "") {
  const city = String(cityName).trim();
  return { primary: `gay ${city} guide`, secondary: [`queer ${city}`, `LGBTQ travel guide ${city}`, `gay travel ${city}`], searchIntent: "city overview and links to specialist guides", ownerPage: "/{city}" };
}
