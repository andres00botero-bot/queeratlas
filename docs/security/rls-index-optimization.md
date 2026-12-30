# RLS and duplicate-index optimization

Migration: `supabase/rls-index-optimization-v1.sql`. Preflight covered the live public policy catalogue (221 policies across 51 tables), index definitions, UNIQUE/PK constraints, foreign-key/dependency metadata and stored/application references to the affected constraint names.

## Preserved authorization

The migration uses ALTER POLICY to wrap direct, statement-constant auth.uid()/auth.jwt() calls in scalar SELECTs. Roles, command, names, RLS status, restrictive/permissive type and row-dependent checks are unchanged. Existing cached calls are not wrapped again. A temporary lexer skips SQL literals and quoted identifiers. The helper is dropped within the migration; no new public runtime function or SECURITY DEFINER permission is introduced.

Only five proven-identical permissive profile policies are removed. Each removal asserts matching roles, command, policy type, USING and WITH CHECK against the retained policy. Every restrictive privacy/editorial gate remains. Distinct policies with different conditions or role coverage are retained; the multiple-permissive-policies Advisor category is not treated as proof that all those rules are redundant. Future authorization changes must review all remaining applicable policies, as before.

## Indexes

Removed duplicate UNIQUE constraints/backing indexes:

| Table | Removed | Retained |
| --- | --- | --- |
| public.member_favorites | member_favorites_user_favorite_key | member_favorites_user_id_favorite_id_key |
| public.member_profiles | member_profiles_user_id_key | member_profiles_pkey |
| qa_retired_atlas_20261203.member_plans | member_plans_user_client_key | member_plans_user_id_client_id_key |

The migration asserts equivalent index columns, operators, collations, ordering, included-column count, predicate/expression, uniqueness, validity, null semantics and access method, plus constraint timing. It never removes a primary, clustered or replica-identity index. Removal has no CASCADE; a missing equivalent constraint, stored-routine reference or dependency blocks the transaction. Existing column-based ON CONFLICT upserts and uniqueness remain.

Each removed index occupied 16 KiB at preflight. This is a small storage/write-maintenance cleanup, not evidence that these three indexes caused the previous RAM incident. No rows, tables, foreign keys, table grants or retained primary keys are removed.

## Verification

`npm run test:rls-index-optimization` runs actual SQL against disposable PGlite. Before/after snapshots compare anon, owner, other member and admin SELECT/INSERT/UPDATE/DELETE results, blocked-user and owner-only restrictive gates, ownership transfer, quoted SQL-like text, quoted identifiers and upserts. It also checks dependency refusal/rollback, idempotence, retained policy types/roles/commands and unique constraints. Fixtures create redundant constraints with separate ALTER statements because PostgreSQL coalesces identical declarations within a single CREATE TABLE.

The existing privacy, directory/friends, admin messaging, Rooms, ambassador, geocode, home-summary and event-venue SQL checks are included in the consolidated verification. No production member or editorial row is written for testing. Live follow-up compares the complete policy metadata against preflight and reruns the Advisors. No full application build or browser inspection is required to establish these database invariants; neither is claimed.

Apply after earlier authorization/schema migrations. Reapplying old migrations may recreate old policies or constraints; subsequent schema delivery should run the relevant verification rather than assuming old scripts are an idempotent final state.

Reference: [Supabase RLS performance](https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select).

## Live result

After applying the migration, the auth_rls_initplan warning count fell from 111 to zero and duplicate_index from three to zero. Five exact duplicate policies were removed (221 public policies became 216). Complete before/after catalogue comparison found zero changes to surviving roles, commands, policy types or conditions after canonicalizing only the added auth scalar SELECT wrappers. All three canonical replacement constraints remain, and the three redundant constraints are absent.

The multiple_permissive_policies category remains at 44 (previously 45): rules with distinct predicates or role coverage were not merged. The separate function search_path warnings and other security recommendations were outside this RLS/index change. No throughput/RAM improvement percentage is claimed without a workload benchmark.

All nine consolidated checks passed, with a focused retry after correcting a PL/pgSQL record/alias name conflict and the test fixture's initially coalesced duplicate constraints. Both errors were corrected before live execution. No application source or UI was changed.
