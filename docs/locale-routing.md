# Atlas language selection

The shared page proxy owns language negotiation across the homepage, city guides, entity pages, hubs and member pages. API calls and static assets bypass language routing.

Priority:

1. A published language in the requested URL controls that page.
2. A valid manual choice saved by either existing language selector controls unprefixed page requests, including English.
3. Otherwise, negotiate the browser's Accept-Language priorities against published languages. Honour q weights, q=0 exclusions, regional tags and wildcards. English participates normally.
4. Use country inference only when the browser supplies no usable published preference and has not excluded that language.
5. Fall back to English if no supported choice is available.

An old qa_locale cookie without qa_locale_preference=manual is not a manual choice. Visiting a translated link does not overwrite a saved manual choice. The explicit /en entry remains an English selection and redirects to the existing unprefixed English canonical with the query intact.

Document loads, client navigations and prefetches use the same decision. Visitor-dependent redirects are private and non-cacheable. Known search crawlers get stable unprefixed English canonical pages regardless of visitor cookies, browser language or country; explicit translated URLs retain their language and existing indexing rules.

This changes routing, not translation coverage. Canonical aliases, city slug normalization, HTML language headers, manual language selectors and current SEO eligibility remain in place.

Regression coverage: node scripts/test-locale-negotiation.mjs, plus existing home-search-locale, locale-seo-consistency and seo-foundation suites.
