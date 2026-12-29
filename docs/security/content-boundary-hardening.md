# Publiceringsgränser och stads-SEO

Migration: `supabase/content-boundary-hardening-v1.sql`, efter befintliga ambassador/content-submission/city-migrationer.

## Behörigheter som bevaras

| Användare | Avsedd väg |
| --- | --- |
| Vanlig medlem | Skicka eget bidrag till `qa_content_submissions`; admin granskar. |
| Admin | Befintlig direkt redigering/publicering samt åtkomst till stoppade poster. |
| Äldre betrodd publicerare utan ambassadörstilldelning | Befintlig direkt publicering enligt `qa_legacy_city_publisher()`. |
| City Ambassador | Befintlig `qa_ambassador_save`, inom aktiv stadstilldelning. |
| Venue Ambassador | Samma RPC inom aktiv venue-tilldelning. |
| Adminens server | Stads-SEO via service-klienten; nyckeln är endast på servern. |
| Interna skrivtriggers | Befintlig SECURITY DEFINER-körning som ägare; SEO räknas om även efter ambassadörsändringar. |

Inga nya publiceringsvägar eller tilldelningar införs. READ-guarden på places/events är restriktiv: draft, hold, rejected, blocked och not_published döljs för anon/vanliga medlemmar. Admin kan fortfarande läsa dessa. `seo_indexable=false` ensamt döljer inte publicerat innehåll och ändrar inte dess SEO-inställning.

Startsidan använder dessutom samma statusregel före featured-urval, sökdata och lokala uppdateringar. Eventlistor och kalender filtrerar också status. Server- och webbläsarcachens startsidesnycklar har nya versioner så att tidigare underlag inte återanvänds av den nya koden.

## Samlad verifiering

- `node scripts/test-ambassador-program.mjs`: riktig migrering i isolerad PGlite-databas, inklusive medlem/CA/VA/admin, fel scope, paus/utgång, legacy trust, versionskonflikt, historik och återställning. Utökad med stoppade/publicerade-noindex-poster, eget pending-bidrag/admin-granskning och SEO-anropsrättigheter.
- `node scripts/test-publication-boundaries.mjs`: verkliga home-loaders/projektioner med syntetiska data, featured/local picks, globala/lokala events och kalender.
- Efter live-migrering: läs tillbaka policytyp/villkor, funktionsrättigheter och jämför anonym/admin-läsning i read-only-transaktion med rollback. Inga produktionsinlägg skapas för testet.

Grund för policyernas samspel: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security). Auditens första A1-bedömning rättades när den restriktiva policyn verifierades; ändringen skärper grundregeln men ska inte beskrivas som ett tidigare bevisat publiceringsintrång.

## Verifierat resultat 2026-12-29

Migreringen är applicerad i Supabase. Anonym läsning returnerade noll stoppade venues/events och behöll två publicerade noindex-venues. En verklig adminidentitet, simulerad endast i en read-only-transaktion utan exponerade kontouppgifter, kunde läsa alla 48 hold/rejected-venues. Direkt SEO-RPC nekas anon/authenticated; service_role har kvar EXECUTE. Fyra befintliga submission-policyer är oförändrade.

Elva riktade testskript och scoped ESLint passerade. En ny testfixtur behövde tömma adminens syntetiska JWT-sub innan byte till anon; den justeringen berörde endast isolerad testkod. Rolltesten bekräftar även att den tidigare restriktiva INSERT-policyn redan blockerade vanlig direktpublicering. Ingen produktionspost skapades eller ändrades för verifieringen. Fullständigt bygge och visuell/deployment-granskning ingick inte.
