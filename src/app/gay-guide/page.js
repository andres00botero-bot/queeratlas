import { serializeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import EditorialDisclosure from "@/components/editorial/EditorialDisclosure";
import { getPublishedEditorialRecord } from "@/lib/editorialData";
import { buildEditorialAuthorJsonLd, EDITORIAL_TEAM, GUIDE_EDITORIAL_META } from "@/lib/editorialTrust";
import { keywordOwnership } from "@/lib/seo/keywordOwnership";
import JourneyDeck from "@/components/seo/JourneyDeck";

export const metadata = {
  title: "Plan a Gay City Break",
  description: "Plan a gay city break around neighbourhoods, nightlife and event dates. Open local guides and check individual venue details before you go.",
  keywords: [
    keywordOwnership.gayGuide.primary,
    ...keywordOwnership.gayGuide.secondary,
  ],
  alternates: {
    canonical: "/gay-guide",
  },
  openGraph: {
    title: "Plan a Gay City Break | Queer Atlas",
    description: "Plan a gay city break around neighbourhoods, nightlife and event dates. Open local guides and check individual venue details before you go.",
    url: "https://www.queeratlas.app/gay-guide",
    siteName: "Queer Atlas",
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "Plan a Gay City Break | Queer Atlas",
    description: "Plan a gay city break around neighbourhoods, nightlife and event dates. Open local guides and check individual venue details before you go.",
  },
};

export const revalidate = 600;

const CITY_HIGHLIGHTS = [
  { slug: "berlin", label: "Berlin", note: "techno gravity + leather history" },
  { slug: "madrid", label: "Madrid", note: "late pride momentum + huge street social" },
  { slug: "new_york", label: "New York", note: "dense venue mix across borough energy" },
  { slug: "sao_paulo", label: "Sao Paulo", note: "massive scale + all-night crossover flow" },
  { slug: "bangkok", label: "Bangkok", note: "Silom nightlife lanes + sauna network" },
  { slug: "sydney", label: "Sydney", note: "harbour lifestyle + iconic queer nightlife" },
];

const TRAVEL_STACK = [
  "Start with city guide context: neighborhood pulse, safety tone, and scene density.",
  "Build a nightly arc: warm-up cafe or bar, 1 to 2 core venues, then late options.",
  "Overlay events by date window so your itinerary aligns with real crowd momentum.",
  "Save fallback venues in each category to avoid dead nights or closed doors.",
];

const faqs = [
  {
    question: "What is Queer Atlas Gay Guide?",
    answer:
      "It is a global gay travel guide focused on nightlife clarity, local context, and community-updated venue signal instead of generic tourist lists.",
  },
  {
    question: "What can I discover in each city guide?",
    answer:
      "You can browse bars, clubs, saunas, hotels, cruising areas, events, and scene-ready tips in one place, with vibe tags and opening-hour context.",
  },
  {
    question: "How should I use the guide for a real trip?",
    answer:
      "Open your target city first, save places by vibe, check date-matching events, and build a route that starts social and peaks at late-night venues.",
  },
  {
    question: "Is this guide only for major capitals?",
    answer:
      "No. Queer Atlas includes flagship capitals and rising regional scenes so travelers can discover both iconic hubs and newer nightlife signals.",
  },
];

export default async function GayGuidePage() {
  const editorial = await getPublishedEditorialRecord("guide:gay-guide", {
    ...GUIDE_EDITORIAL_META.gayGuide,
    author: EDITORIAL_TEAM,
  });
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": "https://www.queeratlas.app/gay-guide#article",
    headline: "Plan a Gay City Break",
    url: "https://www.queeratlas.app/gay-guide",
    datePublished: editorial.publishedAt,
    dateModified: editorial.updatedAt,
    author: buildEditorialAuthorJsonLd(editorial.author),
    ...(editorial.reviewer ? { reviewedBy: buildEditorialAuthorJsonLd(editorial.reviewer) } : {}),
    ...(editorial.sources.length > 0 ? { citation: editorial.sources.map((source) => source.url) } : {}),
    publisher: { "@id": "https://www.queeratlas.app/#organization" },
    publishingPrinciples: "https://www.queeratlas.app/editorial-policy",
  };
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.queeratlas.app/" },
      { "@type": "ListItem", position: 2, name: "Gay Guide", item: "https://www.queeratlas.app/gay-guide" },
    ],
  };

  return (
    <main className="min-h-screen bg-[#050505] px-6 py-8 text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleJsonLd) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />

      <div className="mx-auto max-w-6xl">
        <section className="rounded-[32px] border border-white/10 bg-[radial-gradient(circle_at_10%_10%,rgba(244,114,182,0.12),transparent_28%),radial-gradient(circle_at_90%_14%,rgba(34,211,238,0.12),transparent_30%),linear-gradient(160deg,rgba(20,20,20,0.96),rgba(10,10,10,0.99))] p-8 shadow-[0_30px_90px_rgba(0,0,0,0.45)]">
          <p className="text-xs uppercase tracking-[0.3em] text-white/45">Global Gay Travel Intelligence</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em]">Plan a gay city break</h1>
          <p className="mt-4 max-w-4xl text-sm leading-7 text-white/78 sm:text-[15px]">
            Choose a city break around the places and events you want to visit. Compare neighbourhoods, check venue entry details and confirm dates before booking. For the wider planning basics, read the <Link href="/lgbtq-travel-guide" className="text-cyan-200 underline underline-offset-4">LGBTQ+ travel guide</Link>.
          </p>
          <p className="mt-3 max-w-4xl text-sm leading-7 text-white/68">
            Start with the <Link href="/topics/nightlife" className="text-fuchsia-200 underline decoration-fuchsia-200/50 underline-offset-4 hover:text-fuchsia-100">nightlife topic hub</Link>, then layer{" "}
            <Link href="/topics/events" className="text-cyan-200 underline decoration-cyan-200/50 underline-offset-4 hover:text-cyan-100">events-first routing</Link> to turn broad city intent into concrete route decisions.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/events/calendar" className="motion-safe:animate-pulse rounded-full border border-white/45 bg-gradient-to-r from-cyan-200 via-fuchsia-200 to-lime-200 px-5 py-3 text-sm font-black uppercase tracking-[0.12em] text-black shadow-[0_0_42px_rgba(34,211,238,0.34),0_0_24px_rgba(244,114,182,0.22)] transition hover:scale-[1.02] hover:shadow-[0_0_62px_rgba(34,211,238,0.42),0_0_34px_rgba(244,114,182,0.30)]">
              Open global events
            </Link>
            <Link href="/cities" className="rounded-full border border-fuchsia-100/44 bg-gradient-to-r from-fuchsia-500/30 via-violet-400/24 to-cyan-300/22 px-4 py-2.5 text-sm font-bold text-fuchsia-50 shadow-[0_0_28px_rgba(217,70,239,0.18)] transition hover:-translate-y-[1px] hover:border-fuchsia-100/62 hover:from-fuchsia-400/38 hover:via-violet-300/30 hover:to-cyan-200/28 hover:shadow-[0_0_38px_rgba(217,70,239,0.26)]">
              Explore all cities
            </Link>
            <Link href="/" className="rounded-full border border-lime-100/40 bg-gradient-to-r from-lime-300/24 via-cyan-300/22 to-white/12 px-4 py-2.5 text-sm font-bold text-lime-50 shadow-[0_0_28px_rgba(190,242,100,0.14)] transition hover:-translate-y-[1px] hover:border-lime-100/58 hover:from-lime-200/32 hover:via-cyan-200/28 hover:to-white/18 hover:shadow-[0_0_38px_rgba(190,242,100,0.22)]">
              Start from homepage
            </Link>
            <Link href="/topics/nightlife" className="rounded-full border border-fuchsia-100/28 bg-fuchsia-100/[0.08] px-4 py-2.5 text-sm font-bold text-fuchsia-50 transition hover:border-fuchsia-100/48">
              Explore queer nightlife
            </Link>
            <Link href="/topics/safety" className="rounded-full border border-cyan-100/26 bg-cyan-100/[0.08] px-4 py-2.5 text-sm font-bold text-cyan-50 transition hover:border-cyan-100/46">
              Read travel safety context
            </Link>
          </div>
        </section>

        <EditorialDisclosure
          className="mt-5"
          author={editorial.author}
          reviewer={editorial.reviewer}
          publishedAt={editorial.publishedAt}
          updatedAt={editorial.updatedAt}
          researchScope={editorial.researchScope}
          changeLog={editorial.changeLog}
          sources={editorial.sources}
        />

        <JourneyDeck
          className="mt-8"
          eyebrow="Build a better night out"
          title="Choose the route that fits your trip"
          intro="Move from a city decision to venues and date-specific events without losing the local context."
          cards={[
            { href: "/cities", kicker: "Destination", title: "Compare gay-friendly cities", description: "Open a city guide for neighbourhoods, places and scene depth.", accent: "cyan" },
            { href: "/topics/nightlife", kicker: "Nightlife", title: "Find your kind of night", description: "Explore bars, clubs, techno, rooftops and sauna routes.", accent: "fuchsia" },
            { href: "/events/calendar", kicker: "Dates", title: "Check events before you go", description: "Find what is on tonight, this weekend, or during your trip.", accent: "amber" },
          ]}
        />

        <section className="mt-8 rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(22,22,22,0.94),rgba(10,10,10,0.98))] p-6">
          <h2 className="text-xl font-semibold tracking-[-0.01em]">Top Gay Travel Cities Right Now</h2>
          <p className="mt-2 text-sm leading-7 text-white/70">
            Start with high-signal cities where queer life is visible, social, and easy to enter.
          </p>
          <p className="mt-2 text-sm leading-7 text-white/66">
            Try direct long-tail paths like <Link href="/berlin/discover/queer-techno-clubs" className="text-fuchsia-200 underline decoration-fuchsia-200/50 underline-offset-4 hover:text-fuchsia-100">best queer techno clubs in Berlin</Link> or{" "}
            <Link href="/new_york/discover/events-tonight" className="text-cyan-200 underline decoration-cyan-200/50 underline-offset-4 hover:text-cyan-100">LGBTQ events tonight in New York</Link>.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CITY_HIGHLIGHTS.map((city) => (
              <Link
                key={city.slug}
                href={`/${city.slug}`}
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 transition hover:border-white/24 hover:bg-white/[0.07]"
              >
                <p className="text-sm font-semibold text-white/88">Queer {city.label}</p>
                <p className="mt-1 text-xs text-white/58">{city.note}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(20,20,20,0.94),rgba(10,10,10,0.98))] p-6">
          <h2 className="text-xl font-semibold tracking-[-0.01em]">How To Plan With This Gay Guide</h2>
          <ol className="mt-3 space-y-2 text-sm leading-7 text-white/72">
            {TRAVEL_STACK.map((step) => (
              <li key={step} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                {step}
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/64">
            <Link href="/queer-guide" className="rounded-full border border-white/14 bg-white/6 px-3 py-1 transition hover:border-white/30 hover:text-white">
              Compare with queer guide
            </Link>
            <Link href="/lgbtq-travel-guide" className="rounded-full border border-white/14 bg-white/6 px-3 py-1 transition hover:border-white/30 hover:text-white">
              Read LGBTQ+ travel guide
            </Link>
            <Link href="/now" className="rounded-full border border-white/14 bg-white/6 px-3 py-1 transition hover:border-white/30 hover:text-white">
              Live world news signal
            </Link>
          </div>
          <p className="mt-3 text-sm leading-7 text-white/66">
            For deeper comparison, open <Link href="/topics/community" className="text-white/90 underline decoration-white/40 underline-offset-4 hover:text-white">community-focused nightlife hubs</Link> and{" "}
            <Link href="/topics/hotels" className="text-white/90 underline decoration-white/40 underline-offset-4 hover:text-white">gay hotels and queer accommodation</Link> before finalizing your city stack.
          </p>
        </section>

        <section className="mt-8 rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(20,20,20,0.94),rgba(10,10,10,0.98))] p-6">
          <h2 className="text-xl font-semibold tracking-[-0.01em]">Gay Guide FAQ</h2>
          <div className="mt-4 space-y-3">
            {faqs.map((item) => (
              <article key={item.question} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <h3 className="text-sm font-semibold text-white/92">{item.question}</h3>
                <p className="mt-2 text-sm leading-7 text-white/72">{item.answer}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
