# Public read usage optimization

Investigation on 30 December 2026 found 330.134GB uncached egress in the current billing cycle, while the database occupied only 54.2MB. Last-24-hour gateway logs showed approximately 45.7k venue, 33.8k review and 21.7k event requests. Missing successful-response lengths prevent assigning exact billed GB to each endpoint. Historical statement statistics are cumulative since 3 December, not daily counts.

## Changes

- `server/publicEventCatalog.js`: one complete anonymous/RLS-filtered source snapshot shared by calendar rendering, SEO city discovery, city navigation counts and `/api/public-events`. Data Cache lifetime is 60 seconds; simultaneous loads in one process share a promise. Pagination is stable and complete. Compression is internal to the cache, preserving all event fields and intelligence while fitting Next's per-entry limit. Pages are not cached independently, avoiding inconsistent page generations after an insertion.
- Date/status filtering and seed merging remain outside the source cache. Midnight cannot retain yesterday's upcoming events solely because source rows remain cached. Database rows continue to override matching seeds, including expired overrides.
- Browser event loading uses the same server source. If that API fails, the existing direct paginated read remains available. Failed catalogue reads throw inside the cache and the API returns 503/no-store; partial data cannot become a successful cached catalogue.
- `server/publicPlaceData.js`: city/ID-scoped public venue data, including complete venue intelligence, descriptions and rating totals, shares a 60-second compressed cache across public detail/SEO requests. No global venue-catalogue cache or member response is created.
- `qa_review_stats_v1(bigint[])`: returns only per-venue positive finite rating counts/totals, bounded to 1000 IDs. Both server venue reads and city UI use it. Existing paginated fallback remains only for absent-function rollout compatibility; timeouts and permissions errors do not trigger another review scan. Actual review text, safety scores, writing and moderation flows remain unchanged. The city UI skips its redundant full `places_with_stats` download after successful aggregation.
- `qa_city_place_counts_v1()`: grouped city venue/service counts replace global row downloads. Keeps the existing navigation eligibility/deduplication semantics, separate from the global Places counter's service eligibility. Shared count cache is 300 seconds; event counts use the same event source and current date.
- SEO service reads are scoped to their city instead of downloading services for every city.
- Existing authenticated admin event invalidation now expires the event tag immediately. Authorized ambassador revalidation also expires event/venue, count, home and inventory tags. Direct database/editor changes without these callbacks become visible after cache refresh (60 seconds for source content; 300 seconds for counts, with normal stale-while-revalidate behavior). Existing UI optimistic saves and direct member/admin write paths remain intact.

## Security and operations

Shared source reads use a dedicated stateless public client: no service key, browser session, forwarded cookies or Authorization header. Both new SQL functions are stable SECURITY INVOKER, pin an empty search_path, retain all existing table RLS and expose no review text/member fields. No table data, indexes, policies or memberships are deleted or changed.

This reduces future Supabase catalogue transfers; it does not erase the 330GB already recorded. Compare daily egress and endpoint counts after release with the baseline above. Bot/build/tool traffic versus normal visits still needs separate attribution; a Node user agent alone does not establish abuse. No savings percentage is promised before observing production traffic.

## 31 December follow-up: event request count

Equal 00:00–08:00 UTC windows on 30/31 December showed event calls increasing from 7166 to 8284 while daily database egress fell. The new source cache used 200-row pages unnecessarily: logs on 31 December show 931–934 successful Node calls at each offset 0/200/400/600/800. These are five reads per complete cache fill, not five complete catalogue downloads. Browser broad 1000-row calls fell from 1679 to 984; their exact origin (older open clients or fallback) was not established. Do not equate an increase in request count with an increase in transferred bytes.

The source now uses 1000-row pages, matching the existing PostgREST limit. A 912-event cache fill needs one read instead of five (80% fewer calls for that operation only). The already compressed complete snapshot still retains every event field and intelligence, and catalogues larger than 1000 still paginate completely. Cache TTL, public RLS identity, invalidation and date filtering remain unchanged.

Overlapping browser event loads now share their API request and, on outage, one fallback scan. The shared promise is discarded on success or failure; later refreshes, including refresh after a save, are fresh. This does not cache member data or suppress the direct fallback needed for availability.

## Remaining city-read reduction

09:00–14:00 UTC logs on 31 December showed 3560 full venue-by-ID reads, 1643 city venue reads, 1610 city service reads, 1042 city-registry reads and 610 global venue page reads. Of the latter, 518 selected every column. Successful responses generally omit content-length, so these counts do not establish an exact billed-byte ranking. Full catalogue sweeps are a clearer avoidable byte cost than small empty editorial lookups.

- City hotel-guide metadata and rendering previously loaded the entire SEO inventory (all venues, events and services) to select one city's hotels. They now reuse city-scoped venue data, preserving the existing published-hotel rule including published noindex hotels. Full SEO inventory remains available for sitemap and global topic operations that genuinely need it.
- City-page event and service reads now filter by city in PostgREST, retain complete pagination and every existing intelligence field, and refresh when the city changes. They continue to use the original caller's client and RLS, including direct refresh after edits.
- Public service reads share a compressed 60-second per-city Data Cache across SEO and canonical pages. Raw canonical intelligence/evidence stays intact; the existing normalized/fallback representation for discovery and city lists is applied after the raw cache read. Partial errors cannot be cached as complete. No user session enters this cache.
- Published dynamic city configurations share a 60-second cache, tagged `qa-cities`/`atlas-metrics`; existing admin create/update routes expire the city tag after their authorization checks. Essential guides, research sources and dynamic/static merge behavior are retained.
- Concurrent public venue and service requests share their cold load rather than repeating the same query before the cache fills.
- City venue lists ignore realtime venue/rating changes proven unrelated to their current city/venue IDs. Moves into/out of the city and ambiguous replica-identity UPDATE/DELETE payloads still refresh. Global views retain global refreshes. The ID set is tagged with its city to avoid using a previous city's IDs during navigation.

Member inboxes, private events, reminders, submissions, actual review bodies and all write/authorization flows are outside these new shared caches. No records or intelligence are deleted. Cache lifetimes remain short; direct database edits without invalidation callbacks use normal bounded refresh behavior. Measure production egress after release rather than promising a savings percentage.
