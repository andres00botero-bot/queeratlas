# Compact homepage data

Migrations: `supabase/home-summary-v1.sql`, then `supabase/home-summary-v2.sql`. These functions are read-only SECURITY INVOKER, with an empty search_path, explicit execution grants and the caller's existing RLS. No content, assignments or member settings are changed.

## Data flow

The home HTML and `/api/home-data` use the same cached summary, refreshed every 60 seconds and shared across concurrent loads. They no longer load every place, every event description, the complete news feed or individual reviews. Inventory totals now come from grouped SQL counts, so the shared counter also avoids fetching the full venue/service ID catalogue. Existing 300-second inventory caching, last-good snapshots and unknown-count behavior remain.

The database returns:

- Up to two upcoming events, one local venue, latest local news and accurate venue/event counts per city. City switching stays immediate and does not depend on a truncated global event list.
- Three recent news stories and the newest global fallback, even when it is older than those three.
- At most 16 venues with substantive intelligence as a shortlist. The existing JavaScript quality score selects the displayed featured venue from that bounded set. The shortlist uses topic depth and review signals; it does not promise the identical winner from the previous full-catalogue scan.
- Three city signals and an aggregate upcoming-event count. Seed events are supplied as compact upcoming identity/date records, with database overrides and existing normalized duplicate rules retained.

Only the selected featured venue and compact city summaries reach the browser. The legacy events/places arrays remain empty for response compatibility; they are no longer the homepage's data source. Counters never derive from those empty arrays. Local summaries and city signals survive API refreshes and browser-cache restoration. Complete server data avoids a duplicate hydration fetch, including when a feed is genuinely empty.

The existing debounced `/api/search` suggestions and full search remain independent of home data and retain their save/navigation actions. Search itself still uses its existing database search RPC and fallback; this change does not redesign that subsystem.

Snapshot failures use the last successful home snapshot, or an explicitly partial empty state with available inventory counters. There is no full-catalogue fallback. No private message, review text or news author identifier is included in the projection.

## Verification

`npm run test:home-summary-db` applies the actual migration twice in an isolated PGlite database and exercises anon/RLS reads, more than 3,000 inventory records, 1,501 reviews, local/global news, future/past/cancelled/held events, seed overrides, bounded rows and grouped counts. Inventory and publication tests exercise the real app loaders through query adapters; review, home search and city-count regressions are retained.

Live read-only verification after migration returned 239 city summaries, at most two events per city, 16 featured candidates and four news stories. The complete database JSONB summary was 258,674 bytes; the browser receives only one selected featured candidate. Cold execution of summary plus counters measured 3,250 ms in that check. This is not a measured browser-load speedup or a before/after benchmark.

Nine targeted checks including scoped ESLint passed. The broader search-trust script, which audits more than 250 city/category searches, exceeded the 45-second test budget; it did not report an assertion failure before termination. The search implementation was unchanged. No full build or visual/deployment inspection was performed.

## Regression correction: test the actual public request budget

The original live verification above overrode statement_timeout to 12 seconds. That was insufficient acceptance evidence: the real anon role has a 3-second budget. The actual PostgREST request failed with 57014 after approximately 3.35 seconds, causing both empty local updates and an unknown event total. This was an introduced regression, not missing content.

V2 groups city aggregates once and materializes ranked rows once, extracts intelligence fields together and avoids unnecessary full regex normalization for already-normal ASCII text. Unicode, control characters and repeated spaces retain the original normalization. The public role's timeout is unchanged. The real public HTTP request now returned 200 with 906 events, two Copenhagen events, a local venue and four news stories; the final observed request took 2,527 ms including network overhead. The published `/api/home-data` was also checked and returned events=906, complete Copenhagen updates and partialData=false. These timings are observations, not a guarantee under all load.

Timeout fallbacks are now marked incomplete and excluded from CDN/browser successful-data caches. The browser key and server summary key are versioned to discard previously incomplete cached data. A failed initial summary is eligible for retry; known successful data is retained if a later request fails. Regression checks cover both cold failure and last-successful fallback. Future performance acceptance must use the actual API role and request path without an extended timeout.
