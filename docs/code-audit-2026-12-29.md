# QueerAtlas – kodgranskning 2026-12-29

Granskad revision: `1c698286`, med befintliga lokala ändringar. Ingen appkod, produktionsdata, databasstruktur eller behörighet ändrad under granskningen. Rapporten är en prioriterad granskning av arkitektur och centrala flöden, inte en garanti att varje rad eller användarfall är felfritt.

Uppföljning efter separat godkänd implementation: A1 korrigerad (befintlig restriktiv policy var verksam), grundregeln skärpt. A2 och A3 åtgärdade genom `content_boundary_hardening_v1` live och tillhörande appändringar. Tolv riktade kontroller inklusive lint passerade; anonym/admin-läsning och funktionsrättigheter verifierades i produktionen med read-only-transaktioner. Se `docs/security/content-boundary-hardening.md`. A4–A10 ingick inte i denna korrigering.

Nästa godkända implementation: A5 och A6 åtgärdade i appkoden. Omdömen pagineras och summeras med begränsad minnesanvändning; ofullständiga review-svar presenteras inte som kompletta antal. Service-statistik hämtar publiceringsfälten och ofullständiga inventeringar ersätter inte en korrekt cachepost. Senast kända totalsumma eller explicit okänt värde används vid fel. Åtta riktade testskript och scoped ESLint passerade. Se `docs/statistics-reliability.md`. Ingen databasändring behövdes; fullständigt bygge och visuell kontroll ingick inte.

A4-uppföljning: startsidan använder nu `qa_home_summary_v1` och gemensam inventory använder grupperade SQL-räknare. Ingen hel katalog eller enskilda review-rader laddas för startsidan. Aktuella lokala funktioner, nyheter, utvald venue och sökvägar behålls med kompakta stadssammanfattningar. Migrationen är applicerad och live-svaret mätt, med begränsningar dokumenterade i `docs/homepage-data-loading.md`. Riktade kontroller och lint passerade; bredare search-trust nådde 45-sekundersgränsen. A7–A10 återstår.

A7-uppföljning: både suggest och retrieve kräver verifierad medlemssession, bounded input och en gemensam atomisk serverkvot innan Mapbox får anropas. Mapbox har en delad 6-sekundersdeadline; Search Box använder bara Geocoding v6 som reserv, i stället för två normala parallellanrop. Geocode-quota-v1 är applicerad live; privata kvottabeller/RLS och service-only RPC-grants verifierade. Sex kontroller inklusive lint passerade utan betalda provideranrop. Skyddets gränser och reservvägar beskrivs i `docs/security/geocoding-protection.md`; detta är ingen global Mapbox-kontobudget. A8–A10 återstår.

A8, RLS/index-uppföljning: migreringen `rls_index_optimization_v1` är applicerad. Auth-initplan-varningar 111→0 och indexdubbletter 3→0. Fem identiska profilpolicyer borttagna; samtliga 216 kvarvarande policyers roller, kommandon, typ och villkor verifierades mot förhandskatalogen, med endast auth-cachningen normaliserad. Nio kontroller passerade. Olika överlappande regler har behållits (44 Advisor-fynd), och separata funktions-search_path-varningar ingick inte i denna ändring. Se `docs/security/rls-index-optimization.md`.

Search_path-uppföljning: `function_search_path_hardening_v1` är applicerad för de 18 granskade signaturerna. Varningarna har gått från 18 till 0. Exakt pg_proc-jämförelse visar endast den avsedda konfigurationsändringen; kroppar, standardparametrar, rättigheter, ägare, OID och säkerhetsflaggor är oförändrade. De 13 anslutna triggerdefinitionerna och read-only-kontrollresultaten är också oförändrade. Tio kontroller passerade. Se `docs/security/function-search-path-hardening.md`.

## Omfattning och evidens

- Inventering av src (597 filer) och API-rutter. Riktad läsning av autentisering/återställning, admin- och ambassadörskontroller, kontoradering, bildgalleri, kalender, kontakt, dataladdning, statistik, publiceringsfilter, formatterad text och SEO/språk.
- Läsning av live-databasens RLS-policyer, relevanta triggerfunktioner, funktionsrättigheter och aggregerade antal. Inga medlemsmeddelanden eller kontouppgifter hämtades.
- Supabase Advisors: sju varningsgrupper. Samtliga public-tabeller har RLS aktiverat; det säger inte att alla policyer är tillräckligt restriktiva.
- 22 lokala testskript: 19 godkända, tre misslyckade. Separat reproduktion bekräftade trunkerade review-beräkningar. Underlag: `output/code-audit/checks-2026-12-29.json`.
- Ingen produktionsskrivning eller attacktest. Inget fullständigt bygge, ny lintkörning, visuell kontroll, e-postleveranstest eller lasttest. WAF/CDN-regler och aktuell PostgREST-radgräns har inte granskats. npm advisory-kontrollen blockerades först av DNS och sedan certifikatvalidering; beroendenas aktuella sårbarhetsstatus är därför okänd. TLS-validering stängdes inte av.

## Prioriterade fynd

### A1 – korrigerad bedömning: Befintlig restriktiv policy stoppar direkt publicering

Källa: `supabase/core-rls-hardening.sql:59` samt live `pg_policies`, tabellrättigheter och triggerdefinitioner.

Rättelse efter fördjupad kontroll: den ursprungliga metadatafrågan utelämnade fältet `permissive`. På både places och events finns `qa_editor_insert` som **RESTRICTIVE**, med `qa_legacy_city_publisher()` som villkor. Den kombineras med AND och blockerar vanliga medlemmars direkta INSERT trots den breda permissiva grundregeln. Den tidigare slutsatsen om ett konstaterat kringgående var fel. Befintligt ambassadörstest verifierar också denna spärr redan före den nya migreringen.

Åtgärden är försvar på ytterligare en nivå: även den permissiva grundregeln begränsas till samma avsedda publicerare. Admin och äldre uttryckligen betrodda publicerare utan ambassadörstilldelning behålls; ambassadörer använder befintlig scoped RPC. Vanliga medlemmars bidrag fortsätter i `qa_content_submissions`.

Prevention: granska alltid policytyp, roller, tabellprivilegier, funktioner och triggers tillsammans. Förekomsten av en bred permissiv policy bevisar inte ensam ett kringgående.

### A2 – P1: Hold/rejected-venues filtreras inte bort från startsidans datapayload

Källor: `src/lib/homeDataApi.js:148`, `:168`, `:183`; `src/lib/placesDataApi.js:219`; `supabase/core-rls-hardening.sql:57`.

fetchPlacesForAtlas hämtar samtliga places. homeDataApi skickar dessa vidare och väljer featured venue utan isPublishedEntity-filter. Live-tabellen har offentlig SELECT med true. Vid granskningen fanns 15 hold, 33 rejected och två pending med seo_indexable=false. isPublishedEntity avvisar hold/rejected, men anropas inte i detta flöde.

Konsekvens: poster som andra publiceringsytor exkluderar kan finnas i det offentliga home-data-svaret och komma in i sök-/featured-underlaget. Granskningen fastställer datavägen, inte att samtliga poster syns i en viss rendering. Noindex i sig är inte sekretess; hold/rejected måste få en tydlig, konsekvent publiceringsregel.

Åtgärd: skilj publiceringsstatus från SEO-indexering, använd ett gemensamt publiceringsfilter före urval/serialisering och avgör vilka redaktionella fält som alls får läsas offentligt. Kontrollera motsvarande filter i kalender och events; eventScope kontrollerar datum/event_status, inte seo_quality_status.

### A3 – P1: Anonymt tillgänglig RPC kan låsa och uppdatera stads-SEO

Källa: `supabase/admin-city-seo-auto-refresh-v3.sql:66` och live definition/rättighet för `public.qa_refresh_city_seo_status(text)`.

Funktionen är SECURITY DEFINER och anon har EXECUTE. Definitionen saknar anropar-/rollkontroll, tar FOR UPDATE-lås på staden, räknar venues/services/events och uppdaterar seo_indexable, seo_requirements och updated_at.

Konsekvens: en utloggad anropare kan initiera privilegierat skrivarbete och konkurrera om samma stadslås. Argumentet ger inte fri SQL eller valfria SEO-värden; risken är obehörigt arbete, låskonkurrens och onödiga omskrivningar. Funktionen anropades inte under audit.

Åtgärd: stäng direkt publik EXECUTE på denna skrivrutin och behåll endast de avsedda interna/admin-vägarna. Testa att befintliga triggers och adminflöden fortsätter fungera. Advisors varnar även för andra SECURITY DEFINER-funktioner; det är inte elva bevisade exploateringar, bland annat kan triggerfunktioner inte normalt anropas som vanliga RPC:er.

### A4 – P2: Startsidan laddar hela katalogen innan den begränsar första svaret

Källor: `src/lib/homeDataApi.js:148`, `:211`, `:269`; `src/features/events/fetchEventRows.js:2`; `src/lib/placesDataApi.js:219`.

Startsidan hämtar alla events med select('*'), alla places med beskrivningar/intelligence och review-underlag samt nyheter och separat inventory. Först därefter begränsas HTML-underlaget till 80 events/120 places. Det fullständiga home-data-svaret innehåller katalogen. Live-underlaget var 6 743 venues och 896 events.

Konsekvens: cachemissar orsakar katalogstora läsningar, serialisering och minnesarbete. Detta är en belagd skalningsrisk, inte bevis att just den orsakat tidigare RAM/swap-incident. Cache och delning av pågående laddning minskar frekvensen men inte kostnaden per kall laddning.

Åtgärd: separat liten startsidesprojektion, databasfiltrerade kommande events och serverbaserad sökning med begränsad träfflista. Behåll lokal stadsfunktion och nuvarande resultatkvalitet. Mät DB-tid, överförda byte, serverminne och svarstid före/efter.

### A5 – P2: Omdömen kan räknas fel när en ID-grupp har fler än API-gränsen

Källa: `src/lib/placesDataApi.js:98`–review-frågan vid rad 108.

Place-ID:n delas i grupper om 1 000, men reviews-svaret för varje grupp pagineras inte. En ID-grupp kan innehålla långt fler än 1 000 review-rader. Ett isolerat test med 1 001 reviews och ett API-svar begränsat till 1 000 gav computedCount=1000. Live har 1 381 reviews; en deterministisk 1 000-place-ID-grupp hade 1 371 reviews. Den faktiska projektgränsen och den opåordnade place-frågans exakta gruppering har inte verifierats, så faktisk underräkning kvantifieras inte här.

Konsekvens: reviewCount och avgRating kan beräknas på ofullständigt underlag. Åtgärd: aggregera count/avg per place i databasen eller paginera review-raderna med stabil sortering; behåll samma synlighetsregler.

### A6 – P2: Services-statistiken saknar publiceringsfält och döljer laddningsfel

Källa: `src/lib/atlasMetrics.js:12`, `:16`, `:17`, `:53`.

Service-frågan väljer bara id/name/city men filtreras sedan med isPublishedEntity, som behöver seo_indexable/seo_quality_status. Kolumnerna finns i live-tabellen, inklusive en rejected service. Ett frågefel returnerar dessutom [] och hela resultatet cachas upp till 300 sekunder som om det vore en korrekt totalsumma; placesResult.error förs inte heller vidare.

Konsekvens: services som ska exkluderas kan räknas med för registrerade städer. Vid timeout kan Places plötsligt sjunka utan indikering. Detta berör även den nyligen ändrade gemensamma räknaren och behöver rättas konsekvent vid källan.

Åtgärd: inkludera publiceringsfälten och hantera partiella fel uttryckligen. Behåll senast kända verifierade totalsumma eller markera otillgängligt; cachelagra inte fel som en fullständig nolla. Testa fel på sida 1 och senare sida samt rejected service.

### A7 – P2: Geokodningsproxy saknar skydd i applikationslagret mot kostsam användning

Källa: `src/app/api/geocode/suggest/route.js:85`, `:93`, `:111`.

En valfri icke-tom sessionToken räcker; det är ingen inloggningskontroll. Rutten kan göra två externa Mapbox-anrop per sökning och använder no-store. Ingen applikationsbegränsning per användare/IP eller fetch-timeout finns i rutten. Infrastrukturens eventuella skydd är inte verifierat.

Konsekvens: en publik anropare kan belasta kvoter och upptagna serveranrop. Åtgärd: begränsa rutten till avsedda användare om den bara används i redigeringsformulär, inför lämplig kvot/debounce, längdgräns och avbrottstid. Granska även kontaktformulärets spam-/volymkontroll; textvalidering efter request.json är inte en begäransstorleksgräns.

### A8 – P2: Databasen har ackumulerade policyer och prestandavarningar

Live Advisors: 113 auth_rls_initplan, 45 multiple_permissive_policies, tre grupper duplicate_index och 18 function_search_path_mutable. Två duplicerade indexgrupper finns på aktiva member_favorites/member_profiles, en i pensionerat schema.

Konsekvens: onödigt arbete per rad, extra indexunderhåll och svåröverblickbar policylogik. Varningarna är inte en mätning av deras andel av aktuell RAM-belastning. Ta inte bort UNIQUE/PK-index blint.

Åtgärd: dokumentera avsedd rollmatris, konsolidera policyer med rolltester och optimera konstanta auth-anrop där semantiken tillåter det. Kontrollera beroenden innan identiska index tas bort. Fastställ search_path för relevanta funktioner.

Advisors-dokumentation: [RLS initplan](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan), [permissiva policyer](https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies), [duplicerade index](https://supabase.com/docs/guides/database/database-linter?lint=0009_duplicate_index).

### A9 – P2: Testsviten är inte grön och ger ingen sammanhängande releasegaranti

19/22 valda skript passerar. test-city-hero-copy och test-city-hero-i18n misslyckas kring Montenegro, inklusive saknad spansk hero-copy. test-regressions rapporterar sex assertion-fel kring eventlänk, admin-helper, vibes, profilchips och desktop-sökdropdown. Dessa sex är testresultat, inte sex verifierade produktfel; flera är källkodsmönster som behöver jämföras med aktuell implementation.

Åtgärd: rätta verkliga innehålls-/beteendefel och uppdatera föråldrade assertioner med beteendebaserad kontroll. Lägg till regressioner för A1, A2, A5 och A6. Bygge, lint och e2e återstår före en kommande release med korrigeringar.

### A10 – P3: Skydd mot kända läckta lösenord är avstängt

Supabase Advisor rapporterar auth_leaked_password_protection. Det är en konfigurationslucka, inte evidens för att konton blivit övertagna. Bedöm tillgänglighet/kostnad innan aktivering och behåll fungerande magic-link och återställningsflöden. [Supabase password security](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Kontroller utan identifierat blockerande fel i genomlästa delar

- Adminens event–venue-rutt verifierar token med getUser och qa_is_admin; skriver genom en avsedd RPC.
- Galleriuppladdningen begränsar storlek/pixlar, accepterar avsedda bildformat och återkodar med sharp. Skyddade venues har särskild åtkomstkontroll.
- Kontoradering kräver verifierad token, exakt bekräftelse och färsk inloggning; den koden har inte bevisats fungera genom ett riktigt raderingstest.
- Formatterade beskrivningar byggs av React-textnoder/strong/listor, inte godtycklig HTML.
- Lokala tester för återställning, ambassadörer, admin, direktmeddelanden, rooms, eventkoppling, JSON-LD och språkval passerar. Detta bevisar inte SMTP-leverans eller alla produktionens RLS-regler.

## Rekommenderad genomförandeordning

1. A1–A3: täpp till skrivbehörigheter, konsekvent publicering och anonym skriv-RPC med isolerade rolltester.
2. A5–A6: rätta omdömen och statistik; säkerställ oförändrad produktfunktion.
3. A4 och A7–A8: minska kall laddning och externa anrop, optimera dokumenterade DB-flaskhalsar med mätning.
4. A9: grön beteenderelevant testsvit, ett samlat bygge/lint/e2e inför release. Slutför dependency-audit när verifierad npm-åtkomst fungerar.

Själva granskningen var read-only. Senare godkänd korrigering av A1–A3 beskrivs i uppföljningen ovan. Övriga befintliga lokala ändringar har lämnats orörda.
