import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildIndexNowPayload,
  buildPublishedEntityIndexNowUrls,
  filterIndexNowUrls,
  INDEXNOW_KEY,
  INDEXNOW_KEY_LOCATION,
  isAllowedIndexNowUrl,
  isValidIndexNowKey,
  normalizeIndexNowUrl,
} from "../src/lib/seo/indexNow.js";

assert.equal(isValidIndexNowKey(INDEXNOW_KEY), true);
assert.equal(isValidIndexNowKey("short"), false);
assert.equal(
  INDEXNOW_KEY_LOCATION,
  "https://www.queeratlas.app/259be8ea0ee343c1b2d47469936b2fd9.txt"
);

assert.equal(normalizeIndexNowUrl("/now/news"), "https://www.queeratlas.app/now/news");
assert.equal(normalizeIndexNowUrl("https://www.queeratlas.app/now/news/"), "https://www.queeratlas.app/now/news");
assert.equal(normalizeIndexNowUrl("https://queeratlas.app/now"), "");
assert.equal(normalizeIndexNowUrl("/now?member=1"), "");

assert.equal(isAllowedIndexNowUrl("/berlin"), true);
assert.equal(isAllowedIndexNowUrl("/berlin/discover/queer-techno-clubs"), true);
assert.equal(isAllowedIndexNowUrl("/paris/discover/queer-techno-clubs"), false);
assert.equal(isAllowedIndexNowUrl("/topics/nightlife"), true);
assert.equal(isAllowedIndexNowUrl("/dictionary"), true);
assert.equal(isAllowedIndexNowUrl("/topics/not-a-topic"), false);
assert.equal(isAllowedIndexNowUrl("/admin"), false);
assert.equal(isAllowedIndexNowUrl("/api/admin/indexnow"), false);

const filtered = filterIndexNowUrls([
  "/now/news",
  "/now/news",
  "/admin",
  "https://example.com/now",
]);
assert.deepEqual(filtered.accepted, ["https://www.queeratlas.app/now/news"]);
assert.equal(filtered.rejected.length, 2);

const eventUrls = buildPublishedEntityIndexNowUrls(
  "event",
  { id: "event-1", name: "Pride Night", city: "Berlin" },
  {}
);
assert.deepEqual(eventUrls, [
  "https://www.queeratlas.app/events/calendar",
  "https://www.queeratlas.app/berlin",
  "https://www.queeratlas.app/berlin/events/pride-night--event-1",
]);

assert.deepEqual(buildPublishedEntityIndexNowUrls("service", {
  city: "new_york", name: "Community Center", id: 12,
}), [
  "https://www.queeratlas.app/new-york",
  "https://www.queeratlas.app/new-york/services/community-center--12",
]);
assert.equal(isAllowedIndexNowUrl("/new_york"), false);
assert.equal(isAllowedIndexNowUrl("/unknown-city/services/test--1"), false);
assert.equal(buildPublishedEntityIndexNowUrls("event", {
  city: "New Orleans", name: "Gay Easter Parade New Orleans 2027", id: 898,
}).at(-1), "https://www.queeratlas.app/new-orleans/events/gay-easter-parade-new-orleans-2027--898");

const payload = buildIndexNowPayload(INDEXNOW_KEY, eventUrls);
assert.equal(payload.host, "www.queeratlas.app");
assert.equal(payload.keyLocation, INDEXNOW_KEY_LOCATION);
assert.deepEqual(payload.urlList, eventUrls);

const routeSource = readFileSync("src/app/api/admin/indexnow/route.js", "utf8");
assert.match(routeSource, /hasAuthorizedSeoAdminRequest/);
assert.match(routeSource, /DEDUPE_WINDOW_MS = 5 \* 60 \* 1000/);
assert.match(routeSource, /AbortSignal\.timeout\(8000\)/);

const sqlSource = readFileSync("supabase/indexnow-submissions-v1.sql", "utf8");
assert.match(sqlSource, /enable row level security/);
assert.match(sqlSource, /qa_is_admin\(\)/);
assert.match(sqlSource, /to service_role/);
assert.doesNotMatch(sqlSource, /for insert\s+to authenticated/i);

const publicKeyFile = readFileSync(`public/${INDEXNOW_KEY}.txt`, "utf8").trim();
assert.equal(publicKeyFile, INDEXNOW_KEY);

console.log("[indexnow] PASSED");

const { notifyAdminEntityChange } = await import("../src/lib/seo/indexNowClient.js");
const originalFetch = globalThis.fetch;
const requests = [];
try {
  globalThis.fetch = async (path, options) => {
    requests.push({ path, ...JSON.parse(options.body) });
    return Response.json({ ok: true });
  };
  const client = { auth: { getSession: async () => ({ data: { session: { access_token: "mock" } } }) } };
  const previous = { city: "New Orleans", name: "Old Name" };
  await notifyAdminEntityChange(client, "event", previous, null);
  await notifyAdminEntityChange({}, "event", previous, { id: 898 });
  assert.equal(requests.length, 0);
  await notifyAdminEntityChange(client, "event", previous, { id: 898 }, "Next Name");
  assert.deepEqual(requests[0], {
    path: "/api/admin/indexnow",
    source: "admin-update",
    urls: [
      "https://www.queeratlas.app/events/calendar",
      "https://www.queeratlas.app/new-orleans",
      "https://www.queeratlas.app/new-orleans/events/old-name--898",
      "https://www.queeratlas.app/new-orleans/events/next-name--898",
    ],
  });
  for (const [type, folder] of [["place", "venues"], ["service", "services"], ["event", "events"]]) {
    await notifyAdminEntityChange(client, type, previous, { id: 898 });
    assert.equal(requests.at(-1).source, "admin-delete");
    assert.equal(requests.at(-1).urls.at(-1), `https://www.queeratlas.app/new-orleans/${folder}/old-name--898`);
  }
} finally {
  globalThis.fetch = originalFetch;
}
console.log("[indexnow] admin changes PASSED");
