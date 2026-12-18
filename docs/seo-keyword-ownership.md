# Sökbehov och sidägarskap för hela Queer Atlas

Fastställt som arbetskarta 18 december 2026. Gäller alla städer via gemensamma sidfamiljer, inte en lista med utvalda venues.

**Masterfil:** [seo-search-intent-map.json](seo-search-intent-map.json). [CSV för översikt och filtrering](seo-search-intent-map.csv). Kartan innehåller 50 sökbehov, alla 16 befintliga discover-kategorier och fem dokumenterade luckor. CSV är en export av JSON, inte en separat källa att redigera.

De gemensamma sidmallarna är nu anpassade till rollerna: stadsöversikter, kategorier, detaljsidor och globala guider får tydligare rubriker, inledningar och kontextuella internlänkar. Runtime-filerna `keywordOwnership.js` och `queryLandingMap.js` följer kartans ägarskap. Detta är inte en garanti om hur Google rankar; faktisk huvudtext och fungerande nästa steg är viktigare än sökordslistor.

## Huvudägare

| Besökarens behov | Primär befintlig sida | Sidans uppgift |
| --- | --- | --- |
| Hitta Queer Atlas | `/` | Varumärke, produkt och tydliga vägar vidare |
| Välja destination | `/cities` | Jämföra och öppna stadsguider |
| Allmän LGBTQ-reseguide | `/lgbtq-travel-guide` | Bred planering; inkluderar relevanta gay/queer-ordvarianter |
| Utforska en stad | `/{city}` | Områden, övergripande scen, praktiska förutsättningar och länkar till rätt kategori |
| Bläddra bland många venues | `/{city}/directory` | Katalog och bredd; stadssidan ger överblicken |
| Välja hotellstad | `/topics/hotels` | Boendevägledning och stadsväljare |
| Jämföra hotell i en stad | `/{city}/discover/queer-hotels` | Skillnader mellan boenden och områden |
| Bedöma ett namngivet hotell | `/{city}/venues/{slug}--{id}` | Hotellspecifika fakta, intelligence och väg till bokning |
| Välja nattliv mellan städer | `/topics/nightlife` | Hitta stad och typ av kväll |
| Hitta lesbisk/sapphisk destinationsguide | `/topics/community` | Länka till faktiska lokala guider; inte till privata People/Rooms |
| Välja datum och destination för events | `/events/calendar` | Global kalender |
| Se kommande evenemang | `/events/happening-soon` | Kommande period, inte ett löfte att allt sker i kväll |
| Bedöma ett namngivet event | `/{city}/events/{slug}--{id}` | Rätt upplaga, datum, plats, program och biljetter |
| Bedöma ett namngivet venue | `/{city}/venues/{slug}--{id}` | Besök, öppettider, målgrupp och tillträdesregler |
| Kontakta en namngiven tjänst | `/{city}/services/{slug}--{id}` | Relevant tjänsteinformation och kontakt/bokning |
| Läsa generella säkerhetsråd | `/topics/safety` | Förberedelser och praktiska råd med begränsningar |
| Se riskkarta | `/qari` | Jämföra landkontext och gå till underlag |
| Undersöka ett lands riskkontext | `/qari/{country}` | Aktuella lagar, råd och källor; inga säkerhetsgarantier |
| Läsa senaste nyheter | `/now/news` | Nyhetsflöde |
| Förstå en specifik nyhet | `/now/news/{articleId}` | Nyheten och dess belägg; inte permanent destinationsrådgivning |
| Välja restema eller resestil | `/now/collections` | Samlingsöversikt |
| Utforska ett specifikt restema | `/now/collections/{slug}` | Eget redaktionellt urval med tydlig fråga att besvara |
| Förstå queerterminologi | `/dictionary` | Definitioner, nyanser och källor |
| Jämföra publicerade destinationsmått | `/now/rankings` | Mått, metod och begränsningar |
| Fördjupa sig i en studie/metod | `/reports/{slug}` | Rapportens specifika slutsatser och underlag |

## Samtliga stadskategorier

Varje rad gäller `/{city}/discover/{kategori}` i alla städer där innehåll och indexeringspolicy medger det. Exempeltermer beskriver avsikten, inte verifierad sökvolym.

| Kategori | Sökbehov | Tydlig avgränsning |
| --- | --- | --- |
| `queer-bars` | gay bars / queer bars + stad | Barurval, inte hela stadsguiden |
| `queer-clubs` | gay clubs / queer clubs + stad | Klubbar, program och entré; inte alla nattlivsplatser |
| `lesbian-nightlife` | lesbian bars / sapphic nightlife + stad | Sapphiska venues och verifierade återkommande kvällar; skilj dem från bredare alternativ |
| `queer-hotels` | gay hotels / queer accommodation + stad | Jämförelse av hotell; namngivna hotell har egna detaljsidor |
| `gay-sauna-guide` | gay sauna / gay bathhouse + stad | Saunor, tillträde, prisuppgifter och regler |
| `queer-cafes` | queer cafes / LGBTQ-friendly cafes + stad | Caféer och daghäng |
| `events-tonight` | LGBTQ events tonight + stad | Endast rätt lokala datum får beskrivas som i kväll |
| `queer-events-this-week` | gay events this week / weekend + stad | Tydlig aktuell tidsperiod |
| `drag-shows-tonight` | drag shows tonight + stad | Bekräftat datum och faktisk show; en vanlig bar är inte automatiskt en show i kväll |
| `queer-techno-clubs` | queer techno clubs + stad | Musik- och scenmatchning som går utöver den generella klubblistan |
| `underground-queer-nightlife` | alternative / underground queer nightlife + stad | Belagd alternativ scen; inte samma text som techno- eller klubbguide |
| `queer-rooftop-bars` | gay-friendly rooftop bars + stad | Verifierade takbarer/terrasser och praktiska skillnader |
| `queer-friendly-coworking` | LGBTQ-friendly coworking + stad | Belagda arbetsplatser och användbara arbetsvillkor |
| `queer-travel-safety` | is [city] safe for LGBTQ travellers | Stadens breda riskkontext, inte barsortering |
| `queer-safe-areas` | gay area / LGBTQ neighbourhoods + stad | Stadsdelar och praktisk rörelsekontext; ingen garanti om säkerhet |
| `safest-queer-bars` | safe gay bars / LGBTQ nightlife safety + stad | Belagd entré- och inkluderingskontext för barbesök; ingen absolut rangordning av säkra platser |

## Överlapp som ska rättas vid innehållssteget

1. Den tidigare kartan gav stadssidan barsökningar, events, saunor och säkerhetsfrågor samtidigt. Stadens huvuduppgift blir en överblick; kategorierna får mer precisa uppgifter och länkas från överblicken.
2. `/gay-guide`, `/queer-guide` och `/lgbtq-travel-guide` överlappar i äldre sökordsregler. Den breda guidefamiljens mål är `/lgbtq-travel-guide`. `/gay-guide` stöder cityresor med nattliv och `/queer-guide` hjälper besökare välja miljöer som passar dem. Granska befintlig trafik före eventuell sammanslagning. Ingen automatisk omdirigering ingår i denna karta.
3. `/hbtq-guide` omdirigerar redan till `/lgbtq-travel-guide` och är ingen självständig ägare.
4. Äldre `queryLandingMap.js` placerade lokal säkerhetsavsikt på `/now`. Lokal säkerhet hör till stadens säkerhetsguide; `/now/news` äger nyheter.
5. `/events` och `/now` är alias, inte extra ägare. Använd `/events/calendar` och `/now/news` i fortsatt redaktionellt SEO-arbete.
6. Den gamla kartan placerar "gay bars near me" på en global reseguide. Den avsikten kräver lokal relevans och positionskontext; vi ska inte låtsas att en global guide uppfyller den.
7. Stadskategorierna för klubbar, techno och underground samt de tre säkerhetssidorna behöver tydligt skilda innehåll. Om samma urval och samma svar upprepas ska vi utreda konsolidering, inte bara byta sökord.

Dessa är verifierade överlapp i våra regler och sidroller. Faktisk konkurrens i Google är ännu inte fastställd. För det krävs samma sökfråga, jämförbar period, språk/land/enhet och data om vilka URL:er Google visat. Att två sidor får visningar för liknande ord är inte ensamt ett fel.

## Fem luckor

| Behov | Vad som finns nu | Beslut för nästa innehållssteg |
| --- | --- | --- |
| Stadens alla kommande events | `/{city}/events` omdirigerar till events-fliken på stadssidan | Bedöm en riktig serverrenderad stadskalender på den redan befintliga rutten. Veckoguiden ska inte låtsas täcka alla framtida datum. |
| Restauranger i en stad | Namngivna venue-sidor, ingen verifierad egen discover-kategori | Pröva efterfrågan och innehållstäckning före ny kategori. |
| Cruisingklubbar i en stad | Namngivna venues, ingen egen verifierad discover-kategori | Skilj kommersiella venues från känsliga offentliga mötesplatser; separat säkerhetsbedömning för de senare. |
| Tjänstekategorier i en stad | Services-flik och individuella tjänstesidor | Ingen queryparameter får beskrivas som en egen indexerbar sida. Bedöm kategori först vid relevant urval och efterfrågan. |
| Queera butiker i en stad | Individuella venues, ingen verifierad egen discover-kategori | Namngivna butiker behåller sin roll; kategorier kräver ett eget användbart urval. |

Luckorna är inte beställningar på fem nya mallar. Efterfrågan, datatäckning och säkerhet avgör vad vi bygger.

## Språk och internlänkar

- Ägarskapet följer sökbehovet i varje språk. Översätt naturliga sökfraser, inte enbart den engelska ordlistan.
- Exempel på samma hotellavsikt: `gay hotels Berlin`, `schwulenfreundliche Hotels Berlin`, `hoteles gay en Berlín`, `hôtels gay à Berlin` och `hotéis gay em Berlim`. Alla hör till respektive publicerad språkversion av stadens hotellguide. Ingen efterfrågevolym är fastställd för dessa exempel.
- Bara verkligt lokaliserade, indexeringsberättigade språkversioner ska behandlas som egna SEO-landningar enligt den tekniska språkpolicyn. Kartan certifierar inte översättningstäckning.
- En plats får sin faktiska kategori och målgrupp. Queer-friendly betyder inte automatiskt gaybar, lesbisk bar eller gayägt hotell.
- Stadsöversikt → relevant kategoriguide → namngiven plats/event. Detaljsidan länkar tillbaka till stad/kategori och bara faktiskt relevanta relaterade poster.
- Collections länkar till destinationer och detaljer som hjälper resans tema. Nyhetsartiklar länkar till relevanta permanenta guider när sådan kontext finns.
- Profil, People/Rooms, privata sparlistor och interna sökresultat är produktfunktioner, inte söklandningar att börja indexera.

## Genomförande och mätning

P1 gäller de gemensamma sidmallarna för städer, hotell, bars/klubbar/sapphiskt, daterade events och säkerhet samt namngivna detaljer. P2 utvecklar stödjande informationsbehov. P3 kräver starkare belägg innan större arbete prioriteras. Detta är produktprioritet, inte en uppskattad sökvolymslista.

För varje sidfamilj vid nästa ändring: primärt behov → fungerande svar i huvudtexten → korrekt titel/H1/inledning → relevanta internlänkar → bevarade funktioner. Välj ett begränsat representativt urval för att verifiera mallen, och tillämpa sedan den gemensamma lösningen över berättigat innehåll. Sökord ska inte stoppas in som upprepade listor.

Följ upp klick, visningar och position för samma sökfrågegrupp, sidfamilj, språk och enhet. Separera sidor som håller på att byta canonical. Bedöm efter cirka fyra veckor och längre när Googles ombearbetning kräver det; tillskriv inte varje förändring en viss kodändring.

## Underlag och avgränsning

Verifierat i repo: routemallar, samtliga 16 discover-kategorier, globala topic-hubbar, tidigare ägarskapsfiler och alias. Tidigare Search Console-granskning bekräftar bland annat namngivna venue-sökningar och "lesbian bar lisbon"; ingen ny fullständig query-export eller volymmätning gjordes här.

Fyra avgränsade webbsökningar skilde exempelvis bred stadsguide från hotell- och barurval: [Travel Gay: Berlin](https://www.travelgay.com/destination/gay-Germany/gay-berlin), [visitBerlin: gaybarer](https://www.visitberlin.de/de/blog/die-besten-gay-bars-berlin), [The Independent: LGBTQ-hotell i Berlin](https://www.the-independent.com/travel/europe/germany/berlin/best-lgbtq-hotels-berlin-germany-b2997604.html). Detta är exempel på sidtyp och sökavsikt, inte en rankingmätning eller grund för att kopiera deras innehåll.

Metod: innehållet ska hjälpa besökaren slutföra sin uppgift och ge eget värde enligt [Google Search Centrals innehållsriktlinjer](https://developers.google.com/search/docs/fundamentals/creating-helpful-content).

## Uppdatera kartan

Redigera JSON-masterfilen och kör `node scripts/export-seo-search-intents.mjs`. Exporten kontrollerar unika ID:n, befintliga routemallar, alla topic-hubbar och täckning av de 16 discover-kategorierna, och uppdaterar därefter CSV.


## Implementerat i gemensamma mallar

- Stadsmetadata beskriver överblick över områden, platser och events utan en automatiskt påstådd årsuppdatering.
- Alla 16 kategorier har en tydlig egen fråga och relevanta syskonlänkar. EN/ES/DE har nya kategoriinledningar; befintlig FR/PT-copy återanvänds.
- Globala topic-guider kan länka till alla berättigade städer med underlag, inte bara den äldre förvalda kortlistan. Data grupperas per stad i minnet och befintligt inventarieunderlag återanvänds. En begränsad kortlista visas först; resterande länkar finns i en kompakt expanderbar lista.
- Kategorilänkar i stadens katalog använder redan hämtade venues och befintlig indexeringskvalitet. Inga nya innehållskategorier skapas för luckorna.
- Butiker, restauranger och cruisingklubbar länkar till den verkliga stadskatalogen när egen kategoriguide saknas; de märks inte om till fel kategori.
- Hotellstadsväljaren behålls och kompletteras med vanliga serverrenderade stadslänkar.
- Eventintroduktioner visar befintligt datum och plats, med befintliga kalender-, biljett- och arrangörsfunktioner kvar. Lagrat editorialt innehåll och intelligence skrivs inte om i databasen.
- Nyheter, Dictionary, rapporter och individuella Collections behåller sina redan specifika ämnen. Collections-indexets sökordsroll är övergripande inspiration; tematiska detaljsidor äger sina egna teman.
- Ingen sammanslagning av guideadresser eller ny stadskalender ingår. De fem luckorna är fortfarande separata beslut. Befintlig datumfiltrering och publiceringspolicy behålls.
