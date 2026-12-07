# Spain Booking experiences rollout

Research snapshot: 2026-12-07. Scope: all 12 Spain destinations in `cityCoreConfig`.

Barcelona already has four offers and a sightseeing bus; preserved. Madrid keeps its original three offers and adds Prado Museum admission, with a five-language introduction naming all four.

## Added destinations

Málaga, Torremolinos, Sitges, Gran Canaria, Tenerife, Ibiza, Valencia, Seville, Bilbao and Mallorca: four selected offers each, EN/ES/FR/DE/PT.

- Málaga: Picasso Museum, Caminito del Rey excursion from Málaga city, bay catamaran, Alegría flamenco.
- Torremolinos: El Ranchito horse/flamenco show in Torremolinos; cable car, SEA LIFE and dolphin boat in neighbouring Benalmádena. Location differences explicit in the introduction, titles and descriptions.
- Sitges: sailing/walk/Malvasia combination starting Port d’Aiguadolç, tapas walk, photo walk starting Sitges tourist office, Penedès bike/winery tour with Sitges pickup. Excluded Barcelona airport/transit results. No invented museum admission.
- Gran Canaria: Poema del Mar in Las Palmas, whale/dolphin boat, Banana World guided tour, Aqualand Maspalomas.
- Tenerife: Siam Park in Costa Adeje, Teide sunset/stargazing, whale cruise from Los Cristianos, submarine in Amarilla Golf. No summit permit or cable-car admission implied by stargazing.
- Ibiza: island sightseeing/Can Marçà, independent Formentera same-day return boat, midday/sunset sailing, DJ boat party. Different boarding areas and options explicit.
- Valencia: Bioparc, San Nicolás, Mestalla stadium visit, San José caves excursion. No unverified Oceanogràfic ticket invented.
- Seville: Cathedral/Giralda/Alcázar guided combination, Teatro Flamenco show, Guadalquivir cruise, aquarium.
- Bilbao: Guggenheim, Casco Viejo with pintxo, Gaztelugatxe/Bermeo/Gernika excursion, San Sebastián/Hondarribia/Hendaye/Getaria excursion. Regional trips distinct from city visits.
- Mallorca: Palma Cathedral, Palma Aquarium, Drach/Hams cave excursion, Palma sailing.

## Bus coverage

Six added links: Málaga, Las Palmas (Gran Canaria), Santa Cruz (Tenerife), Valencia, Seville, Palma (Mallorca). Island bus labels name the actual city; these are not island-wide transport passes. Existing Barcelona bus preserved. No additional Madrid bus published without a verified current hop-on/hop-off product.

## Verification scope

Use the existing CJ helper, strip supplier AID/dates/currency, keep prices and availability on Booking. Individually localized copy states relevant pickup, food/drink, access and activity conditions. One final scoped lint/data/render verification phase, exact-file commit and main push. No agents, browser previews, database changes or deployment monitoring.
