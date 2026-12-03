import assert from "node:assert/strict";
import { createPendingLoad } from "../src/lib/pendingLoad.js";

let calls = 0;
let complete;
const load = createPendingLoad(() => {
  calls += 1;
  return new Promise((resolve) => { complete = resolve; });
});

// A cache-miss HTML projection and a full-data API response overlap.
const htmlLoad = load();
const apiLoad = load();
assert.equal(htmlLoad, apiLoad);
await Promise.resolve();
assert.equal(calls, 1);
const firstPayload = { places: [{ id: "first" }], partialData: false };
complete(firstPayload);
const [htmlPayload, apiPayload] = await Promise.all([htmlLoad, apiLoad]);
assert.equal(htmlPayload, firstPayload);
assert.equal(apiPayload, firstPayload);

// The first later request starts a new read, without timers or invalidation.
const laterLoad = load();
await Promise.resolve();
assert.equal(calls, 2);
const laterPayload = { places: [{ id: "later" }], partialData: true };
complete(laterPayload);
assert.equal(await laterLoad, laterPayload);
const afterPartial = load();
await Promise.resolve();
assert.equal(calls, 3, "partial responses must not be retained either");
complete(firstPayload);
await afterPartial;

let failures = 0;
const error = new Error("Synthetic load failure");
const retry = createPendingLoad(() => {
  failures += 1;
  if (failures === 1) throw error;
  return { recovered: true };
});
const failedHtml = retry();
const failedApi = retry();
const rejected = await Promise.allSettled([failedHtml, failedApi]);
assert.equal(failures, 1);
assert.ok(rejected.every((result) => result.status === "rejected" && result.reason === error));
assert.deepEqual(await retry(), { recovered: true });
assert.equal(failures, 2, "rejection must clear the pending load");

console.log("Home pending load: concurrent reads share work; later reads and retries are fresh.");
