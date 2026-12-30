# Fixed search paths for reviewed functions

Migration: `supabase/function-search-path-hardening-v1.sql`.

The 18 reviewed routines cover vibe/tag normalization and migration helpers, numeric clamping, avatar synchronization, updated-at triggers and editorial versioning. Dependency review found application objects in public, built-ins in pg_catalog and compatibility with installed extensions. Neither public nor extensions grants CREATE to anon/authenticated in the live project; the migration refuses to proceed if that trust boundary changes.

The pin is `pg_catalog, public, extensions, pg_temp`. PostgreSQL built-ins come first; application and extension objects remain resolvable; temporary objects are explicitly last. Caller-specific schemas and arbitrary caller search_path entries are excluded. Existing explicitly configured routines and unreviewed overloads are left alone. Optional absent toolkit functions are not recreated.

Only ALTER FUNCTION SET search_path is used. No routine is dropped/recreated; bodies, arguments/defaults, return types, ownership, OIDs, ACLs, volatility, strictness, security-invoker/definer flags and triggers remain unchanged. No RLS, table grants, extension installation or data mutation is part of this migration. All 18 live reviewed functions were SECURITY INVOKER before the change and retain that property.

## Verification

`npm run test:function-search-path` loads the real project SQL definitions into disposable PGlite fixtures (the clamp expression is reproduced from its live definition). It tests scalar helpers, tag enforcement, avatar versions, timestamps, editorial versions and migration-run creation before/after. It also checks unchanged metadata/ACLs/defaults/OIDs, owner/other-member RLS, a hostile caller schema containing a spoofed lower(), unreviewed overload isolation, idempotence and rejection of an untrusted writable extension schema. It extracts function declarations only; historical data migrations are not executed against production.

The consolidated checks also include existing member privacy, RLS/index, friends/directory, admin messaging, Rooms, ambassadors, geocoding, home-summary and event-venue tests. There is no new app package or UI change. Production verification compares all pg_proc attributes except the intended configuration addition, 13 trigger definitions and read-only scalar results with the preflight snapshot, then reruns security Advisors. No full build or visual inspection is claimed, and no workload-speedup percentage is asserted.

Reference: [PostgreSQL function search-path safety](https://www.postgresql.org/docs/17/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY).

## Live result

The security Advisor's function_search_path_mutable count is now zero (previously 18), with the security check reporting complete coverage. All 18 reviewed routines have the pinned path. Exact before/after pg_proc comparison found no other attribute changes; all 13 attached trigger definitions and the read-only scalar smoke results were unchanged. All ten consolidated checks passed. No production content/member rows were modified.
