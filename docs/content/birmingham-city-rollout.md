# Birmingham city rollout — 29 December 2026

Registered Birmingham, United Kingdom, with city-centre map coordinates and Europe/London timezone. Existing city page design, language routing, sitemaps and CJ attraction-link builder are reused. No new affiliate IDs, booking provider, date filters, live prices or popularity claims were introduced.

City description/hero, five Essential guide sections and bespoke metadata descriptions have individually written EN, ES, FR, DE and PT versions in `src/lib/cityBirmingham.js`. Guide sections cover local context, districts/rail and airport access, practical precautions, nightlife/culture and budgeting. Safety prose is practical editorial guidance, not a city safety guarantee or invented QARI score.

Primary city sources are retained in BIRMINGHAM_RESEARCH: Visit Birmingham, VisitBritain, Birmingham Pride, Birmingham LGBT, Birmingham Airport and National Trust. The current Birmingham LGBT centre is at 151 Hurst Street; older Holloway Circus information was not reused. Airport links include current disruption information rather than promising a fixed journey time or timetable.

Booking.com selection uses four observed Birmingham product IDs:

- PRjugcheg7gy — city-centre walking tour.
- PRyigocen9eb — Cadbury World, Bournville; self-guided attraction with booked arrival, not a working-factory tour.
- PRkjf5lk0lcv — SEA LIFE Birmingham admission; timed-entry requirement corroborated by the operator.
- PRc8jyusjrfc — Slogging Gangs walking tour with Edward Shelby; not a TV studio visit.

Discovery source: https://www.booking.com/things-to-do/city/gb/birmingham.en-gb.html
Cadbury product: https://www.booking.com/attractions/gb/pryigocen9eb-cadbury-world-birmingham-admission.en-gb.html
SEA LIFE entry guidance: https://www.visitsealife.com/birmingham/plan-your-visit/before-you-visit/how-do-i-book-a-timeslot/

All four have individual titles/descriptions and practical notes in the five supported languages. Destination URLs pass through the existing CJ builder, with per-experience SID and locale. No confirmed Booking.com hop-on/hop-off product was established, so none was invented.

Verification: `node scripts/test-birmingham-city.mjs` passed city/config/guide registration, five complete locales, search-language eligibility, sources and all 20 locale-specific affiliate links. `git diff --check` passed. Existing whole-catalogue hero tests stop on pre-existing Montenegro missing hero/localization; HEAD confirms it predates this work. Lint did not return and was stopped. Local HTTP request to /birmingham timed out after 30 seconds; rendered UI is not verified. No build or push performed.

Live inventory check found zero Birmingham venues, events and services at the start of this task. No unverified rows or ratings were added. Venue/event population remains separate from this city-guide and experiences rollout.
