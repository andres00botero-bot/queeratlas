# Voices guide editing and venue links

Voices local guides are published `qa_world_news` entries with `member-guide-` IDs. The older `community_guides` table serves a separate Community flow and is not migrated or rewritten here.

## Member and admin workflow

- Every published guide card (featured, secondary and feed) shows **Edit guide** to its author and admin. Ownership comes from `created_by`, never from an alias or a browser-supplied email.
- Opening Edit fills the existing title, city, focus, summary, full body and optional venue. Admin saves directly through an authenticated API with `qa_is_admin`/RLS checks. A member submits an update to the existing editorial queue; the currently published guide remains unchanged until approval.
- Approval updates the existing guide ID rather than inserting another post. Original ownership, public author alias, category and publication date are retained. The timestamp updates and the new venue/body/focus is published. Pending changes are not shown on venues.
- Old published guides without authors are backfilled only from an unambiguous approved create submission with a reviewer. Both existing Voices guides were recoverable; no text was changed and no venue link was guessed.

## Optional venue and Local insight

The form searches venue names with a 350ms debounce, a two-character minimum and an eight-result limit. Results include city labels. Choosing a venue sets the guide city; the venue can also be removed. The database validates that a linked venue is published and in the same city.

**Local insight** is a compact cyan-accented title/author/link list immediately after Know before you go. It is installed in canonical venue/hotel pages, the city venue summary, hotel summary and fallback summary. Empty sections render nothing. Two guides are shown initially, with a link to browse more when needed.

Links use `/now/voices?guide=<id>`, which fetches that published guide, brings it to the front and opens its body. The targeted lookup works independently of older feed caches or the former 30-item Voices cap. Newer edits in the current page take precedence over the initially fetched version. Unavailable links display a status message and keep the rest of Voices usable.

## Data and security

- Migration: `supabase/voices-venue-guides-v1.sql`. Adds nullable venue FK (`ON DELETE SET NULL`), guide focus, update timestamp and a partial venue/date index. Venue deletion unlinks guides; it does not delete them.
- Existing legacy NULL-owner policies must not allow an unreviewed guide edit. Restrictive write gates enforce admin-only publication for guides while leaving published reads available to anonymous and signed-in visitors. A submission guard checks pending status, review metadata and update ownership. Admin recognition uses the existing `qa_is_admin` function.
- Venue previews select only title/alias/date/ID metadata, filter by the indexed venue FK and limit three. They do not download complete guide bodies or the whole feed. Direct guide reads load one row. No emails are included in these public API responses. Authorization responses use `no-store`.
- Existing news/story creation and the unrelated Community guide table retain their separate workflows. Practical venue intelligence is not edited by this feature.

Verification covers actual SQL/RLS and idempotence; old ownership recovery; author/admin/anonymous API behavior; moderation bypass/identity forgery; approval updates without duplicates; city/publication checks; unlink and venue deletion; five UI locales; and a read-only local check of the real published-guide API, Voices page and anonymous edit rejection. No live guide text or venue link was changed during testing.
