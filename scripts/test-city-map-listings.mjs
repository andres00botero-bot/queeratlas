import assert from "node:assert/strict";
import { selectCityMapListings } from "../src/features/city/cityMapListings.js";

const places = [{ id: 1, type: "hotel" }, { id: 2, type: "bar" }, { id: 3, type: "cafe" }, { id: 4, type: "restaurant" }];
const events = [{ id: 10 }];
const services = [{ id: 20 }];
const input = { places, events, services, venueTypes: ["hotel"] };
assert.deepEqual(selectCityMapListings({ ...input, section: "events" }), { places: [], events, services: [] });
assert.deepEqual(selectCityMapListings({ ...input, section: "services" }), { places: [], events: [], services });
assert.deepEqual(selectCityMapListings({ ...input, section: "venues" }), { places: [places[0]], events: [], services: [] });
assert.deepEqual(selectCityMapListings({ ...input, section: "venues", venueTypes: ["cafe", "restaurant"] }).places, [places[2], places[3]]);
assert.deepEqual(selectCityMapListings({ ...input, section: "venues", venueTypes: [] }), { places, events: [], services: [] });
// Home restores the entire inventory even when a previous venue filter existed.
assert.deepEqual(selectCityMapListings({ ...input, section: "home" }), { places, events, services });
assert.deepEqual(selectCityMapListings({ ...input, section: "guide" }), { places, events, services });
assert.deepEqual(selectCityMapListings({ section: "events" }), { places: [], events: [], services: [] });
assert.equal(places.length, 4);
console.log("PASS: Events/Services/Venues isolate inventory; Home restores all kinds despite previous filters; combined categories and empty cities supported");
