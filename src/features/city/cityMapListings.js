export function selectCityMapListings({ section = "home", venueTypes = [], places = [], events = [], services = [] }) {
  if (section === "events") return { places: [], events, services: [] };
  if (section === "services") return { places: [], events: [], services };
  if (section === "venues") return {
    places: venueTypes.length ? places.filter(place => venueTypes.includes(String(place?.type || ""))) : places,
    events: [],
    services: [],
  };
  return { places, events, services };
}
