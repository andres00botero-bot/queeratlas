# USA Booking experiences rollout

Research snapshot: 2026-12-05. Scope: the 20 USA destinations in `cityCoreConfig`.

Reuse the compact city experiences panel, four distinct popular offers per destination, individually localized EN/ES/FR/DE/PT. Add a separate hop-on/hop-off link only when verified. Strip supplier AID, currency and dates; use the existing CJ helper. Do not review or replace completed destinations without a new reason.

## Completed before this rollout

New York, San Francisco, Los Angeles, Miami, Chicago.

## Batch 1

Las Vegas, San Diego, Orlando, Washington DC, Seattle, Boston.

Four offers per city. Separate bus/trolley links for all except Orlando. The I-RIDE pass is local transit and is not presented as a sightseeing tour. Seattle bus is seasonal. Universal Orlando product verified through the official catalogue: `prgtgn0rsxgd`; avoid substituting the USA/Canada-resident-only product. Capitol and Smithsonian paid guided products explicitly explain the free official visits/general admission. Accessibility limits belong to the specific tour, not the museum or Capitol as a whole.

## Batch 2: urban destinations

Philadelphia, New Orleans, Atlanta, Dallas, Denver, Austin.

Four offers per city, with separate verified hop-on/hop-off links in Philadelphia and New Orleans. Atlanta uses a clearly described multi-attraction CityPASS, not a standalone aquarium ticket. Atlanta trolley, Denver bus and Dallas open-air van are guided routes, not hop-on/hop-off passes. Dallas trolley excluded from the bus row: despite its legacy URL, the current operator describes a fixed tour without stops. Meow Wolf Grapevine is outside central Dallas; Red Rocks is an excursion outside Denver, not a concert ticket. Lake Austin is distinct from Lady Bird Lake. After batch 2, USA coverage was 17 of 20 destinations.

## Batch 3: smaller destinations — reviewed 2026-12-07

Palm Springs: four offers (Aerial Tramway, celebrity-home tour, San Andreas Fault jeep tour meeting in Indio, drag brunch). Provincetown: two offers (Martinis & Mingle guided outing, explicitly self-guided LGBTQ-history audio walk). Fire Island (`fireisland`): one local Ocean Beach digital scavenger hunt with a remote host, independently confirmed by the operator's Eventbrite listing at Scoops, 310 Bay Walk.

All 20 USA destinations now have at least one selected offer, but only 18 meet the four-offer target. Provincetown and Fire Island have limited selections, not complete four-offer coverage. No additional buses verified. Audio walks and remote games are labelled explicitly; neither is sold as admission or an in-person guide. Excluded repeated scavenger hunts, mainland Bay Shore/Sayville substitutes, distant Death Valley audio tours and unverified lighthouse products. No verified Booking product links found for Provincetown whale/dune tours. Revisit these two destinations only when new suitable inventory becomes verifiable.

## Completion check

Compute coverage from `cityCoreConfig` and `getCityExperiences` before each batch. Run one final scoped lint/data/render verification phase, commit only the batch files and registry changes, then push main. Record new issues in `AGENT-REPORTS.md`. No browser previews or deployment monitoring requested.
