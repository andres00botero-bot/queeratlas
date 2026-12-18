# Search foundation

## Public URL identity

- Public city paths use hyphens; database city keys keep their existing values.
- `routePolicy.js` normalizes only the city segment and known route aliases. It never rewrites entity IDs, search values or API paths.
- English canonical URLs have no `/en` prefix. Explicit `/en` navigation permanently redirects while recording the English preference, preventing locale-cookie loops.
- Canonical URLs, language alternates and XML sitemaps use the same route policy. Query parameters still work in the app but do not enter canonical URLs or sitemaps.
- Legacy events/news/compass links retain the requested language and useful query parameters.

## Indexing

- Admin, development, member workspaces, community, messages, search and API responses receive a matching `X-Robots-Tag: noindex, nofollow`. This is search policy, not access control.
- Published hotels retain their indexable exception. Other entity pages retain their existing content-quality and publication rules, equally across languages.
- City guide and discovery language eligibility is shared by robots metadata, HTML alternates and sitemap generation through `cityLocaleIndexing.js`.
- English-only editorial/legal routes that already declare English canonical URLs receive only English sitemap entries and alternates. Do not advertise untranslated copies as independently localized pages.
- Sitemap entries contain canonical URLs only, are deduplicated and omit query/hash variants. A partial database inventory returns a retryable 503 for affected sitemap feeds instead of a misleading complete-looking list.

## Stored editorial translations

The initial Crew Club, Rampa Club and Taboo translations include descriptions and five intelligence fields in DE/ES/FR/PT. Individual translations are used only while their English source still matches. Original records, evidence and source URLs remain intact; no translation API runs during a page request. This is not a claim that the rest of the venue inventory is translated.

## Validation

- `node scripts/test-seo-foundation.mjs`: actual proxy responses, aliases and cookie flow; metadata across public route families and five languages; private search headers; production sitemap transformations.
- `node scripts/test-locale-seo-consistency.mjs`: city/entity redirects, parameters, reviewed translations and stale-source protection.
- Scoped ESLint with `no-undef:error`, plus representative local HTTP responses and sitemap XML in one final check.

After publication, Google must crawl the changed URLs before Search Console can reflect the new signals. Search positions are outcomes to measure, not a guarantee of this implementation. Core Web Vitals require real field measurements; these URL/indexing checks do not certify performance scores.
