# Address lookup protection

Migration: `supabase/geocode-quota-v1.sql`. The address picker keeps suggestions, selected-address retrieval, outside-city mode and manual map placement for authenticated members, ambassadors and admins. All contribution roles can search; a publishing role is not required for a member to submit a place/event/service for review.

## Server enforcement

- Both suggest and retrieve verify the Supabase session with the existing getUser-based server helper. The picker sends its current access token on both requests. Cross-origin browser requests are rejected as an additional check; Origin is not the authentication mechanism.
- City/query/ID/session-token input is bounded and validated before expensive work. Query length is 3–200 characters. Manual coordinates remain available when lookup fails.
- A service-only, SECURITY INVOKER quota function atomically reserves allowance in a private RLS-enabled schema shared by all instances. Anonymous/authenticated clients cannot execute it or read/write its table. Service-role credentials are never sent to the picker.
- Limits: 90 reserved upstream calls per member/minute; 1,000 per member/UTC day; 3,000 across the address API per UTC day. Suggest reserves two units (primary plus possible fallback); retrieve reserves one. This is a conservative request allowance, not a financial invoice or price estimate. Failed attempts retain the reservation. Retry-After accompanies a rejected quota.
- When quota storage is unavailable, the route fails closed before contacting Mapbox. Identity checks have a 5-second deadline, quota requests 3 seconds, and all Mapbox work shares a 6-second deadline plus request cancellation.
- The quota transaction uses consistently ordered bucket locks and increments only if all limits pass. It stores counters, windows and owner UUIDs; no query, address, token or IP. Owner deletion cascades to its counters. Expired abandoned buckets are removed on a subsequent successful reservation after the retention threshold.

## Avoiding unnecessary paid calls

The picker waits 450 ms after typing and cancels superseded suggestion requests. Normal interactive searches use Search Box once; Geocoding v6 is retained as a fallback only if Search Box yields no usable suggestions, maintaining legacy/global coverage. Search Box payment/rate-limit responses do not trigger a second provider call. Both stages preserve city bounds and use the same search session where applicable. A Mapbox-provided coordinate is validated even in outside-city mode.

No provider-result cache or new persistent address storage is introduced. Search sessions retain the existing selection/retrieve lifecycle. A dedicated server MAPBOX_TOKEN is preferred when configured; existing NEXT_PUBLIC_MAPBOX_TOKEN remains a compatibility fallback. The route budget protects these two Atlas endpoints. It is not a Mapbox-account spending cap and does not cover browser map tiles, direct use of a public token, or external tools. Provider token URL restrictions and account billing alerts are separate controls and were not changed.

Sources checked: [Mapbox Search Box sessions](https://docs.mapbox.com/api/search/search-box/), [Geocoding API](https://docs.mapbox.com/api/search/geocoding/). Session-based Search Box billing differs from Geocoding's request billing; no monetary savings percentage is asserted.

## Verification

`npm run test:geocode-security` uses disposable PGlite for the actual migration (idempotence, deny grants, shared budget, last-unit competition, window expiry, daily/global ceilings, no partial consumption and account-deletion cleanup). Actual route and picker functions execute with authentication/quota/provider adapters: no Mapbox calls for invalid, unauthenticated, denied or unavailable-budget requests; one provider for a normal address, fallback when empty, session propagation, timeouts, retrieve authorization and coordinate bounds. No paid Mapbox requests or production test members are needed for this check.

Requires the repository's existing PGlite test runtime (`npm run setup:member-privacy-tests` once if absent), as do its existing ambassador/privacy SQL tests. Limits can be reviewed using private operational counters and changed through a subsequent migration; no paid rate-limit service or new package is required.

Verified after migration: anon/authenticated have no RPC EXECUTE or private-schema USAGE; service_role has RPC EXECUTE; RLS is enabled; the function is not SECURITY DEFINER. A service-role invalid-input probe was rejected without creating quota rows. Provider calls are tested with adapters to avoid charges; no authenticated browser preview or full production build was performed. Existing ambassador, contact/cron, auth-recovery and event-venue checks plus scoped ESLint also passed.
