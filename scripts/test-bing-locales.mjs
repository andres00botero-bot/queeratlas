import assert from "node:assert/strict";
import { venueLocaleCopy, eventSectionCopy } from "../src/lib/seo/localeListingCopy.js";
const base = {title:"Queer Events Calendar",description:"Worldwide"};
assert.equal(eventSectionCopy("calendar","en",base),base);
assert.equal(eventSectionCopy("search","de",base),base);
assert.equal(venueLocaleCopy("en","Lucca 390","Shanghai"),null);
for (const key of ["title","description"]) {
  const locales = ["de","fr","es","pt"];
  assert.equal(new Set(locales.map(l=>eventSectionCopy("calendar",l,base)[key])).size,4);
  const copies = locales.map(l=>venueLocaleCopy(l,"Lucca 390","Shanghai")[key]);
  assert.equal(new Set(copies).size,4);
  assert.ok(copies.every(c=>c.includes("Lucca 390") && c.includes("Shanghai")));
}
import { entityLocaleCopy } from "../src/lib/seo/localeListingCopy.js";
for (const kind of ["event", "service"]) {
  const values = ["de","es","pt"].map(locale => entityLocaleCopy(locale,"Pride","Berlin",kind,"2027-06-12"));
  assert.equal(new Set(values.map(copy=>copy.title)).size,3);
  assert.ok(values.every(copy=>copy.title.includes("Pride") && copy.title.includes("Berlin")));
  if(kind==="event") assert.ok(values.every(copy=>copy.description.includes("2027-06-12")));
}
console.log("Bing locale regression checks passed.");
