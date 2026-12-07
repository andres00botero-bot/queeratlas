# UK Booking experiences rollout

Research snapshot: 2026-12-07. Scope: the nine UK destinations in `cityCoreConfig`.

London and Brighton already have four offers and a sightseeing bus; preserved.

## Added destinations

Four individually localized offers each, EN/ES/FR/DE/PT:

- Manchester: Etihad Stadium guided tour, National Football Museum, river cruise boarding at Salford Quays, Oasis Wonderwalk. No Old Trafford entry implied by exterior/heritage tours.
- Glasgow: Celtic Park, Clydeside Distillery, city-centre walk, Oban/Glencoe/Highland lochs and castles day tour.
- Belfast: Titanic Belfast including SS Nomadic, Giant’s Causeway day trip, political-history taxi tour of murals/Peace Wall, Game of Thrones studio admission with Belfast coach transfer. Studio outside Belfast, not an outdoor-locations tour.
- Newcastle upon Tyne (`newcastle`): castle admission, Explore Newcastle guided walk, silent-disco walk, Upside Down House at Metrocentre in neighbouring Gateshead. No unrelated Newcastle in another country; excluded Seahouses departure and audio-only Hadrian’s Wall as city admission substitutes.
- Liverpool: The Beatles Story, Anfield, Mersey cruise, Beatles Magical Mystery Tour. Museum and coach tour distinct, stadium visit not a match ticket.
- Edinburgh: castle guided admission, Holyroodhouse, underground vault walk, Loch Ness/Glencoe/Highlands day excursion.
- Bristol: Aerospace Bristol in Patchway, Wake The Tiger, Blackbeard to Banksy walk, St Nicholas Market/air-raid shelter walk.

## Buses

Five verified additions: Glasgow, Belfast, Newcastle/Gateshead Toon Tour, Liverpool general city hop-on/hop-off route, Edinburgh. Newcastle service is seasonal; check future operating dates rather than assuming next season’s schedule. No Manchester or Bristol bus published without a verified hop-on/hop-off product.

## Guardrails and final checks

Same compact design and existing CJ helper. No fixed prices, availability promises, supplier AID or dates in destinations. Tour-specific accessibility constraints, pickup areas, food/drink options and regional travel are explicit where verified. One final scoped lint/data/render verification phase, exact-file commit and main push. No agents, browser previews, database changes or deployment monitoring.
