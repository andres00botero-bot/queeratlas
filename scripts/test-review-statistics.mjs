import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

let source = await readFile(new URL("../src/lib/placesDataApi.js", import.meta.url), "utf8");
source = source.replace('import { supabase } from "./supabase";', "const supabase = null;")
  .replace('import { shouldFallbackFromPlacesWithStats } from "./supabaseErrorGuards";', "const shouldFallbackFromPlacesWithStats = () => false;");
const { fetchPlacesForAtlas } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const places = Array.from({ length: 1001 }, (_, index) => ({ id: index + 1, name: `Venue ${index}`, city: "berlin" }));
const reviews = [
  ...Array.from({ length: 1501 }, (_, index) => ({ id: index + 1, place_id: 1, rating: index < 1000 ? 5 : 1 })),
  { id: 1502, place_id: 1001, rating: 4 },
  { id: 1503, place_id: 1, rating: null },
  { id: 1504, place_id: 1, rating: 0 },
];

function client({ failPage = null, rows = reviews } = {}) {
  const calls = [];
  return {
    calls,
    from(table) {
      let ids, fields, ordered;
      return {
        select(value) { fields = value; return this; },
        in(column, value) { assert.equal(column, "place_id"); ids = value; return this; },
        order(column) { assert.equal(column, "id"); ordered = true; return this; },
        async range(from, to) {
          calls.push({ table, fields, from, to, ids });
          if (table === "places") return { data: places.slice(from, to + 1), error: null };
          assert.equal(table, "reviews");
          assert.equal(fields, "place_id, rating", "Do not download review text or member information");
          assert.ok(ordered, "Review pagination must have a stable ordering");
          if (from === failPage) return { error: { code: "57014", message: "synthetic timeout" } };
          return { data: rows.filter(row => ids.includes(String(row.place_id))).slice(from, to + 1), error: null };
        },
      };
    },
  };
}
const normal = client();
const result = await fetchPlacesForAtlas({ client: normal });
assert.equal(result.error, null);
assert.equal(result.data.length, 1001);
assert.equal(result.data[0].reviewCount, 1501);
assert.equal(result.data[0].avgRating, Number(((1000 * 5 + 501) / 1501).toFixed(1)));
assert.equal(result.data[0].review_count, 1501);
assert.equal(result.data[1000].reviewCount, 1, "A second group of venue IDs must also be processed");
assert.equal(result.data[1000].avgRating, 4);
assert.equal(result.data[1].reviewCount, 0, "Confirmed empty review sets still mean zero");
assert.equal(result.data[1].avgRating, null);
assert.equal(normal.calls.filter(call => call.table === "reviews").length, 3);

for (const failPage of [0, 1000]) {
  const failed = await fetchPlacesForAtlas({ client: client({ failPage }) });
  assert.equal(failed.error, null, "Review failures must not break callers that require venue data");
  assert.equal(failed.statsError.code, "57014");
  assert.equal(failed.data.length, 1001, "A review timeout must not remove venue listings");
  assert.equal(failed.data[0].reviewCount, null, "Partial review pages must never be shown as a complete count");
  assert.equal(failed.data[0].avgRating, null);
}
const exact = await fetchPlacesForAtlas({ client: client({ rows: reviews.slice(0, 1000) }) });
assert.equal(exact.data[0].reviewCount, 1000, "An exact page boundary must terminate after its empty next page");
console.log("Review statistics passed: 1501 reviews, ID groups, stable pagination, averages, empty sets, exact page boundary and first/later-page timeouts.");
