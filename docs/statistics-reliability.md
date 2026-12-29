# Review and Places statistics reliability

## Reviews

`fetchPlacesForAtlas` reads every review page in a stable ID order for each bounded venue-ID group. Only place_id and rating are transferred. Each page is accumulated directly into count/sum per venue; full review text and complete review arrays are not retained in memory. Counts and one-decimal averages retain their existing field names, including legacy aliases.

A confirmed empty review set gives count 0 and average null. A failed page discards the incomplete aggregate, keeps venue listings and returns statsError/unknown review fields instead of presenting a partial count as complete. The separate main error field remains reserved for venue loading failures, so news/search/directory callers retain usable venue data. Home marks statsError as partial data. Existing aggregate fields, when available, retain their fallback precedence. This uses the existing caller's client and RLS; no service key or new public RPC is added.

## Shared Places inventory

The common source for home, Cities and About remains `getAtlasInventory`: eligible venues + eligible services = Places, with separate venues/services and matching city totals. Service queries now include the existing publication fields used by `isPublishedEntity`, alongside id/name/city. No descriptions or intelligence are downloaded for these counters. Publication eligibility is unchanged.

Incomplete venue/service queries throw inside the successful-data cache loader, so partial pages cannot overwrite a complete shared snapshot. Next's existing stale cache behavior remains available; a process-local last-successful snapshot is an additional fallback. Its original generatedAt is preserved. If there is no successful snapshot, counts are null with available=false; listings remain usable and count displays show a dash. This fallback is outside the inventory cache, allowing a later successful load to recover.

The extra snapshot is process-local, not a durable backup. The shared Next cache remains the primary cross-request cache. Home marks failed/stale inventory as partial data. Home server/browser cache keys and the shared inventory key are versioned for these corrected results.

## Regression checks

- `npm run test:review-statistics`: 1,501 reviews for one venue; multiple venue-ID groups; average/aliases; invalid/empty ratings; exact page boundary; first- and later-page failures without lost listings or false partial counts.
- `npm run test:atlas-inventory`: more than 1,000 services; rejected/noindex/unregistered exclusions; city aliases and total sum; first-/later-page service failures; partial venue failure; registry failure; last-good snapshot, no failed cache writes and recovery.

Both checks are included in verify:release. No database migration or production content edit is required.

Homepage optimization follow-up: `home-summary-v1.sql` now computes the inventory groups inside the database via `qa_atlas_inventory_counts_v1`, rather than sending every eligible venue/service row to the server. The publication definition, city filtering, successful-cache-only behavior and fallback states above remain. SQL eligibility and more-than-1,000-row completeness are covered by `test-home-summary-db`; the inventory adapter test now verifies one aggregate-only RPC and recovery.
