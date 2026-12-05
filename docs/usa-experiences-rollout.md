# USA Booking experiences rollout

Research snapshot: 2026-12-05. Scope: the 20 USA destinations in `cityCoreConfig`.

Reuse the compact city experiences panel, four distinct popular offers per destination, individually localized EN/ES/FR/DE/PT. Add a separate hop-on/hop-off link only when verified. Strip supplier AID, currency and dates; use the existing CJ helper. Do not review or replace completed destinations without a new reason.

## Completed before this rollout

New York, San Francisco, Los Angeles, Miami, Chicago.

## Batch 1

Las Vegas, San Diego, Orlando, Washington DC, Seattle, Boston.

Four offers per city. Separate bus/trolley links for all except Orlando. The I-RIDE pass is local transit and is not presented as a sightseeing tour. Seattle bus is seasonal. Universal Orlando product verified through the official catalogue: `prgtgn0rsxgd`; avoid substituting the USA/Canada-resident-only product. Capitol and Smithsonian paid guided products explicitly explain the free official visits/general admission. Accessibility limits belong to the specific tour, not the museum or Capitol as a whole.

## Next batch: urban destinations

Philadelphia, New Orleans, Atlanta, Dallas, Denver, Austin.

## Final batch: smaller destinations

Palm Springs, Provincetown, Fire Island (`fireisland`). Verify departures, seasonality and actual destination coverage. Do not invent four offers or substitute a distant city if Booking inventory is insufficient. Report verified gaps explicitly.

## Completion check

Compute coverage from `cityCoreConfig` and `getCityExperiences` before each batch. Run one final scoped lint/data/render verification phase, commit only the batch files and registry changes, then push main. Record new issues in `AGENT-REPORTS.md`. No browser previews or deployment monitoring requested.
