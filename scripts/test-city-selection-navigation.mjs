import assert from "node:assert/strict";
import { navigateCitySelection } from "../src/features/city/useCitySelectionRouting.js";
import { openEventCard } from "../src/features/city/eventCardInteraction.js";

const calls = [];
const router = {
  push: (...args) => calls.push(["router.push", ...args]),
  replace: (...args) => calls.push(["router.replace", ...args]),
};
globalThis.document = { startViewTransition() { throw new Error("Selection must not capture the entire map"); } };

for (const path of ["/bangkok", "/en/copenhagen", "/de/berlin"]) {
  globalThis.window = {
    location: new URL(`https://www.queeratlas.app${path}?filter=upcoming#events`),
    history: {
      pushState: (...args) => calls.push(["pushState", ...args]),
      replaceState: (...args) => calls.push(["replaceState", ...args]),
    },
  };
  calls.length = 0;
  navigateCitySelection(`${path}?filter=upcoming&eventId=1923#events`, {}, router);
  assert.deepEqual(calls, [["pushState", null, "", `${path}?filter=upcoming&eventId=1923#events`]]);
  calls.length = 0;
  navigateCitySelection(`${path}?placeId=84`, { replace: true }, router);
  assert.deepEqual(calls, [["replaceState", null, "", `${path}?placeId=84`]]);
  calls.length = 0;
  navigateCitySelection(`${path}?serviceId=7`, {}, router);
  assert.equal(calls[0][0], "pushState");
  calls.length = 0;
  navigateCitySelection(`${path}?filter=upcoming#events`, {}, router);
  assert.equal(calls.length, 0, "Already selected URL must not add another history entry");
}

calls.length = 0;
navigateCitySelection("/paris?eventId=9", {}, router);
assert.deepEqual(calls, [["router.push", "/paris?eventId=9", { scroll: false }]]);
delete globalThis.window;
calls.length = 0;
navigateCitySelection("/bangkok?eventId=9", { replace: true }, router);
assert.deepEqual(calls, [["router.replace", "/bangkok?eventId=9", { scroll: false }]]);
delete globalThis.document;
const opened = [];
const event = { id: 1923, name: "Example event" };
openEventCard({ target: { closest: () => null } }, event, item => opened.push(item));
assert.deepEqual(opened, [event], "Description, date and blank card areas open the event");
for (const control of ["calendar button", "title button", "quality button", "link"]) {
  openEventCard({ target: { closest: () => ({ control }) } }, event, item => opened.push(item));
}
assert.equal(opened.length, 1, "Embedded controls must not also open the event");
console.log("PASS: city details update locally without router requests/view transitions; localized URLs, replace, query/hash and fallback preserved");
