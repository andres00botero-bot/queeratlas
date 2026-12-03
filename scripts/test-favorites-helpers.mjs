import assert from "node:assert/strict";

import {
  addFavoriteLocalState,
  computeMissingFavorites,
  mergeFavoriteIds,
  removeFavoriteLocalState,
} from "../src/features/favorites/logic/favoritesMutations.js";
import {
  buildBlockedLookup,
  mergeTrustMembersWithProfileRows,
  normalizeFollowingTargetIds,
} from "../src/features/favorites/logic/favoritesNetwork.js";
import {
  computeFollowingProfiles,
} from "../src/features/favorites/logic/favoritesInsights.js";
import {
  hasProfileFormChanges,
  resolveGreetingByHour,
  resolveMemberDisplayName,
} from "../src/features/favorites/logic/favoritesProfile.js";

function testFavoritesMutations() {
  const removed = removeFavoriteLocalState({
    favorites: ["1", "2"],
    added: [{ id: "1" }, { id: "2" }],
    favoriteId: "2",
  });
  assert.deepEqual(removed.favorites, ["1"]);
  assert.deepEqual(removed.added, [{ id: "1" }]);

  const added = addFavoriteLocalState({
    favorites: ["1"],
    added: [{ id: "1", date: "2026-01-01T00:00:00.000Z" }],
    favoriteId: "2",
    nowIso: "2026-01-02T00:00:00.000Z",
  });
  assert.equal(added.alreadySaved, false);
  assert.deepEqual(added.favorites, ["1", "2"]);
  assert.equal(added.added[0].id, "2");

  const missing = computeMissingFavorites({
    localFavoriteIds: ["1", "2", "3"],
    remoteFavoriteIds: ["1"],
  });
  assert.deepEqual(missing, ["2", "3"]);
  assert.deepEqual(mergeFavoriteIds(["1", "2"], ["2", "3"]), ["1", "2", "3"]);

}

function testFavoritesNetwork() {
  const blocked = buildBlockedLookup([
    { targetType: "place", targetId: 1 },
    { targetType: "event", targetId: 2 },
  ]);
  assert(blocked.places.has("1"));
  assert(blocked.events.has("2"));
  assert.deepEqual(normalizeFollowingTargetIds(["a", "a", "", "b"]), ["a", "b"]);

  const mergedMembers = mergeTrustMembersWithProfileRows({
    leaderboardMembers: [{ user_id: "a", display_name: "Member", avatar_url: "" }],
    followedProfileRows: [{ user_id: "a", display_name: "Alex", avatar_path: "avatars/a.jpg" }],
  });
  assert.equal(mergedMembers[0].display_name, "Alex");
  assert.equal(mergedMembers[0].avatar_path, "avatars/a.jpg");

  const followingProfiles = computeFollowingProfiles({
    followingUserIds: ["a"],
    networkMembers: mergedMembers,
  });
  assert.equal(followingProfiles[0].avatar_path, "avatars/a.jpg");
}

function testFavoritesProfile() {
  assert.equal(resolveGreetingByHour(8), "Good morning");
  assert.equal(resolveGreetingByHour(14), "Good afternoon");
  assert.equal(resolveGreetingByHour(22), "Good evening");
  assert.equal(resolveMemberDisplayName("  "), "Explorer");
  assert.equal(resolveMemberDisplayName(" Alex "), "Alex");
  assert.equal(
    hasProfileFormChanges(
      { displayName: "A", pronouns: "he", homeCity: "X", residentCountry: "Y" },
      { displayName: "A", pronouns: "he", homeCity: "X", residentCountry: "Y" }
    ),
    false
  );
}

function run() {
  testFavoritesMutations();
  testFavoritesNetwork();
  testFavoritesProfile();

  console.log("Favorites helper tests passed.");
}

try {
  run();
} catch (error) {
  console.error("Favorites helper tests failed:");
  console.error(error?.message || error);
  process.exit(1);
}
