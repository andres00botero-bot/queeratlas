import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const metricsSource = await read("src/lib/atlasMetrics.js");
const publicSource = await read("src/lib/publicInventory.js");
const executable = source => source.replace(/^import[^\n]*\r?\n/gm, "").replace(/^export /gm, "");
const cities = [{ key: "berlin", country: "Germany" }, { key: "new_york", country: "USA" }];
const row = { id: 1, name: "Public", city: "berlin", seo_quality_status: "approved", seo_indexable: true };

function fixture() {
  const state = { failServicePage: null, placeError: null, registryError: false, writes: 0, queries: [] };
  const services = [
    ...Array.from({ length: 1001 }, (_, i) => ({ ...row, id: i + 1 })),
    { ...row, id: 1002, seo_quality_status: "rejected" },
    { ...row, id: 1003, seo_indexable: false },
    { ...row, id: 1004, city: "unregistered" },
    { ...row, id: 1005, city: "new-york" },
  ];
  const context = vm.createContext({
    normalizeCitySlug: value => String(value || "").replaceAll("_", "-"),
    listCityRegistry: async () => { if (state.registryError) throw Error("fixture registry timeout"); return cities; },
    fetchPlacesForAtlasMetrics: async () => ({ data: [row, { ...row, id: 2, seo_quality_status: "hold" }], error: state.placeError }),
    supabase: { from(table) {
      assert.equal(table, "services");
      let fields;
      return { select(value) { fields = value; return this; }, order() { return this; }, async range(from, to) {
        state.queries.push({ fields, from });
        if (state.failServicePage === from) return { error: { code: "57014" } };
        return { data: services.slice(from, to + 1).map(item => Object.fromEntries(fields.split(",").map(key => [key, item[key]]))), error: null };
      } };
    } },
    unstable_cache: load => async () => { const result = await load(); state.writes++; return result; },
  });
  vm.runInContext(executable(publicSource) + executable(metricsSource) + "\nglobalThis.inventory = getAtlasInventory;", context);
  return { state, get: () => context.inventory() };
}

const normal = fixture();
const inventory = await normal.get();
assert.equal(inventory.metrics.available, true);
assert.equal(inventory.metrics.venues, 1);
assert.equal(inventory.metrics.services, 1002);
assert.equal(inventory.metrics.places, 1003);
assert.equal(inventory.cities.reduce((sum, city) => sum + city.placeCount, 0), inventory.metrics.places);
assert.equal(inventory.cities[1].placeCount, 1, "City aliases share a counter");
assert.ok(normal.state.queries.every(query => query.fields === "id,name,city,seo_indexable,seo_quality_status"));
assert.equal(normal.state.queries.length, 2);

normal.state.failServicePage = 1000;
const stale = await normal.get();
assert.equal(stale.metrics.places, inventory.metrics.places);
assert.equal(stale.metrics.generatedAt, inventory.metrics.generatedAt);
assert.equal(stale.stale, true);
assert.equal(normal.state.writes, 1, "Failed loads must not replace good cache entries");

for (const failure of ["services-first", "services-later", "venues", "registry"]) {
  const cold = fixture();
  if (failure === "services-first") cold.state.failServicePage = 0;
  if (failure === "services-later") cold.state.failServicePage = 1000;
  if (failure === "venues") cold.state.placeError = { code: "57014" };
  if (failure === "registry") cold.state.registryError = true;
  const result = await cold.get();
  assert.equal(result.metrics.available, false);
  assert.equal(result.metrics.places, null);
  assert.ok(result.cities.every(city => city.placeCount === null));
  assert.equal(cold.state.writes, 0);
  cold.state.failServicePage = null; cold.state.placeError = null; cold.state.registryError = false;
  assert.equal((await cold.get()).metrics.places, 1003, "A cold failure must recover on the next successful load");
}
console.log("Atlas inventory passed: service publication fields, pagination, aliases, shared totals, cold failures, last-good snapshot, no failed cache writes and recovery.");
