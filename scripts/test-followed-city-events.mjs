import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { fetchFollowedCityPreview, normalizeFollowedCityKeys, requireKnownFollowedCities } from "../src/lib/followedCityEvents.js";
import { memberReturnTarget } from "../src/lib/memberReturnTarget.js";

const calls = [];
const fixtures = [
  { id: 1, city: "san_jose", name: "Future", date: "2099-01-03" },
  { id: 2, city: "berlin", name: "Elsewhere", date: "2099-01-03" },
  { id: 3, city: "san_jose", name: "Cancelled", date: "2099-01-02", event_status: "cancelled" },
  { id: 4, city: "san_jose", name: "Past", date: "2000-01-01" },
  { id: 5, city: "san_jose", name: "Continues today", date: "2098-12-30", end_date: "2099-01-01" },
];
const client = { from(table) { calls.push(["from", table]); return {
  select(value) { calls.push(["select", value]); return this; },
  in(key, value) { calls.push(["in", key, value]); return this; },
  or(value) { calls.push(["or", value]); return this; },
  order() { return this; },
  limit(value) { calls.push(["limit", value]); return Promise.resolve({ data: fixtures, error: null }); },
}; } };
const preview = await fetchFollowedCityPreview("san-jose", { client, today: "2099-01-01", mergeEvents: async (rows) => [...rows, { id: "seed", city: "san-jose", name: "Seed discovery", date: "2099-01-04", description: "Not returned", extra: "private irrelevant" }] });
assert.deepEqual(preview.map((event) => event.id), [5, 1, "seed"]);
assert.ok(preview.every((event) => event.city === "san-jose" && !Object.hasOwn(event, "description") && !Object.hasOwn(event, "extra")));
assert.deepEqual(calls.find(([operation]) => operation === "in"), ["in", "city", ["san-jose", "san_jose", "san jose"]]);
assert.deepEqual(calls.find(([operation]) => operation === "limit"), ["limit", 24]);
assert.equal(calls.find(([operation]) => operation === "or")[1], "date.gte.2099-01-01,end_date.gte.2099-01-01");
assert.deepEqual(normalizeFollowedCityKeys(["berlin", "berlin"]), ["berlin"]);
for (const value of ["berlin", ["../admin"], ["BERLIN"], Array(25).fill("berlin")]) assert.throws(() => normalizeFollowedCityKeys(value));
assert.throws(() => requireKnownFollowedCities(["arbitrary-cache-key"], ["berlin"]), /unknown_city/);
const broken = { from() { return { select() { return this; }, in() { return this; }, or() { return this; }, order() { return this; }, limit: async () => ({ error: new Error("unavailable") }) }; } };
await assert.rejects(() => fetchFollowedCityPreview("berlin", { client: broken }), /unavailable/);
assert.equal(memberReturnTarget("/en/berlin?placeId=84"), "/en/berlin?placeId=84");
assert.equal(memberReturnTarget("/copenhagen"), "/copenhagen");
assert.equal(memberReturnTarget("/privacy-settings?onboarding=1"), "/privacy-settings?onboarding=1");
for (const target of ["https://evil.example/", "//evil.example", "/\\evil.example", "/%2f%2fevil.example", "/api/auth", "/admin", "/favorites"]) assert.equal(memberReturnTarget(target), "/");
const routeCode = ts.transpileModule(fs.readFileSync("src/app/api/atlas/city-events/route.js", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
let reads = 0;
const routeExports = {};
const deps = {
  "next/server": { NextResponse: { json: (payload, options) => ({ payload, status: options.status }) } },
  "next/cache": { unstable_cache: (fn) => fn },
  "@/lib/supabase": { supabase: {} },
  "@/lib/server/cityRegistry": { listCityRegistry: async () => [{ key: "berlin" }, { key: "san_jose" }] },
  "@/lib/followedCityEvents": { normalizeFollowedCityKeys, requireKnownFollowedCities, fetchFollowedCityPreview: async () => { reads++; return []; } },
};
vm.runInNewContext(routeCode, { exports: routeExports, require: (id) => deps[id], Date, Set, Promise });
const post = (body) => routeExports.POST({ json: async () => body });
assert.equal((await post({ cities: ["arbitrary-cache-key"] })).status, 400);
assert.equal(reads, 0, "Unsupported city causes no event DB/cache lookup");
assert.equal((await post({ cities: [] })).status, 200);
assert.equal(reads, 0);
assert.equal((await post({ cities: ["berlin", "san-jose"] })).status, 200);
assert.equal(reads, 2);
console.log("Followed cities: bounded reads, canonical aliases, public future/current events, seed support, safe payload/error states and safe city sign-in returns passed.");
