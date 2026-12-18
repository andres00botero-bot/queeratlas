import { keywordOwnership } from "./keywordOwnership.js";

// A planning map, not a Google ranking directive. Local queries belong to the
// matching city/category; current news is not evergreen safety guidance.
const legacyKeys = { home: "globalIntent", lgbtqGuide: "lgbtqTravelIntent", compass: "compassIntent", cities: "citiesIntent", events: "eventsIntent", hotels: "hotelsIntent", nightlife: "nightlifeIntent", safety: "queerSafetyIntent", riskMap: "riskMapIntent", news: "nowIntent", collections: "collectionsIntent" };
export const queryLandingMap = Object.fromEntries(Object.entries(keywordOwnership)
  .filter(([key]) => !["gayGuide", "queerGuide"].includes(key))
  .map(([key, value]) => [legacyKeys[key] || key, { landing: value.ownerPage, queries: [value.primary, ...value.secondary] }]));

queryLandingMap.guideIntent = queryLandingMap.lgbtqTravelIntent;

export function getCityQuerySuggestions(city = "") {
  const name = String(city).trim();
  if (!name) return [];
  return [`gay ${name} guide`, `gay bars ${name}`, `gay clubs ${name}`, `lesbian bars ${name}`, `gay hotels ${name}`, `gay sauna ${name}`, `queer cafes ${name}`, `LGBTQ events tonight ${name}`, `LGBTQ events this week ${name}`, `is ${name} safe for LGBTQ travellers`];
}
