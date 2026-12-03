import assert from "node:assert/strict";
import { buildPlaceSafetySignalMap } from "../src/lib/placeSafetySignals.js";

const nowTs = Date.parse("2026-12-03T12:00:00Z");
const input = {
  places: [{ id: 1 }],
  reviewSafety: [{ place_id: 1, safety: 5, created_at: "2026-12-03T11:00:00Z" }],
  reports: [{ target_id: 1, status: "open", created_at: "2026-12-03T11:00:00Z" }],
  nowTs,
};
const original = buildPlaceSafetySignalMap(input);
assert.equal(original["1"].safetyReviewAvg, 5);
assert.equal(original["1"].safetyReviewCount, 1);
assert.equal(original["1"].openIncidents, 1);
const withRetiredSignals = buildPlaceSafetySignalMap({
  ...input,
  checkins: [{ place_id: 1, checked_in_at: "2026-12-03T11:59:00Z" }],
  liveSignals: [{ place_id: 1, signal_key: "packed", created_at: "2026-12-03T11:59:00Z" }],
});
assert.deepEqual(withRetiredSignals, original, "Retired check-ins/live-vibe must not affect safety signals");
assert.equal("recentCheckins" in original["1"], false);
assert.equal("welcomingSignals" in original["1"], false);
console.log("Retired live-vibe: review scores and report signals retained; retired inputs ignored.");
