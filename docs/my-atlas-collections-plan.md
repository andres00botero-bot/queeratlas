# My Atlas: Profile, Calendar and My picks

Decision, 5 December 2026, owner corrections: make returning to a saved discovery useful. Keep three tabs in this order: Profile, Calendar, My picks. Default to Profile; preserve explicit saved and calendar links. Existing member favourites remain the source of truth. Public editorial Collections keep their established name. Private named groups are Lists; followed cities appear under Your cities. Internal database/document terminology does not rename the public product.

## Follow this city

The city-page hero has a compact Follow this city button. One confirmed write adds that canonical city to My picks / Your cities, independently of saved venues. Show Following and support unfollow. Return signed-out members to the originating city after sign-in, preserving existing authentication/recovery protections. Your cities displays up to three current public events per city and a city-guide link. Cache public per-city previews for five minutes; read only chosen cities, with bounded query size and concurrency. Display an honest empty/error state; do not generate fake activity, auto-subscribe notifications or expose private followed-city lists publicly.

## Experience and visual decision

- Dark plum canvas, lighter slate/plum surfaces, cyan primary actions, restrained violet accents. Use the existing design system and typography. Compact rows on phones; two-column place cards and three-column collection covers on desktop. No permanent sidebar or added navigation buttons.
- Automatically group existing saved items by city. Search and category filters work without creating lists. Optional named collections reference existing saves; notes are private and saved explicitly, across devices.
- Display up to two upcoming saved events with dates and an explicit reminder selector. Saved is interest, Going is intention, neither is a booking. Keep past events accessible, separated from upcoming ones.
- Owner rejected the random saved-place picker as lacking a useful outcome or member interaction. Removed from implementation. Do not infer identity, physical attendance, safety, current opening or proximity.
- Private by default. No public lists, streaks, notification counters, fabricated urgency or automatic permission prompts. Existing Profile and social flows remain available.

## Reminders

Reuse existing calendar entry/reminder/push infrastructure. Reminders are optional per event, at 09:00 the previous day or event day in a displayed timezone. Never invent an event start time. Show success only after persistence. A removed saved event must no longer send reminders. Device push is separately opt-in, discreet on lock screens, with disable and unsupported/denied/error states. Do not advertise background delivery until server deployment, secrets and subscription are verified.

## Delivery order

1. Build automatic city grouping, search, filters, compact cards, empty/error/loading states, and preserve canonical city detail links.
2. Add bounded owner-only collection/note storage with RLS and optimistic concurrency. Never silently substitute device-only storage for cloud sync.
3. Add upcoming events and integrate reliable reminder persistence/cancellation. Scope device state to signed-in account; retain useful calendar entries.
4. Verify account isolation, stale-write conflict, blocked/unsaved objects, localization (en/es/fr/de/pt), keyboard and mobile layouts, calendar navigation, notification permission and failure states.
5. Apply only additive verified schema. Publishing code/activating background delivery is separate from local verification; report exact status.

## Acceptance and evidence

Existing saves and calendars are preserved. A member can find a saved venue, put it in a named list, add a note, reload and see it under the same account. Another account cannot read or overwrite it. Deleting a list keeps saves; removing a save removes it from visible lists and stops its event reminder. Changing reminder modes cannot leave duplicate pending reminders. Filtering uses only saved, nonblocked objects. Password recovery protections are retained; sign-in returns to supported originating city guides.

## Social interaction proposal, not implemented

Invite a friend from a deliberately chosen saved venue/event, share only that public item and an optional message, and continue in existing private Messages. Useful outcome: a reply and shared choice, rather than a random suggestion. Begin with consenting existing friends and existing blocking/message-request rules. Do not expose private saves, infer attendance or automatically invite city followers. Structured RSVP, shared shortlists or room invitations require a separate reviewed flow; do not add them merely to label the product innovative. Validate with a member sending one real invitation and a consenting friend receiving/replying before expanding.

Hypothesis: organizing saves and recording personal context increases meaningful return use. Measure returning-member saved-detail openings and explicit calendar/reminder actions with established aggregate telemetry only; never send notes, searches, venue IDs or member IDs to analytics. Guardrails: load time, failed saves, notification opt-outs, and database read/write volume. Establish baseline before claiming retention lift. First pilot: owner with existing saves, then consenting members; prioritize observed confusion over new features.

Research: Google Maps saved lists, Pinterest boards, Airbnb wishlist notes, Spotify playlist framing. These are pattern references, not evidence that QueerAtlas members will prefer this design.
