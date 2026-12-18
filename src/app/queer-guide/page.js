import { serializeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import EditorialDisclosure from "@/components/editorial/EditorialDisclosure";
import { getPublishedEditorialRecord } from "@/lib/editorialData";
import { buildEditorialAuthorJsonLd, EDITORIAL_TEAM, GUIDE_EDITORIAL_META } from "@/lib/editorialTrust";
import { keywordOwnership } from "@/lib/seo/keywordOwnership";

export const metadata = {
  title: "Queer Travel: Choosing Places That Fit",
  description: "Choose queer travel experiences that fit your interests and comfort. Compare places, visiting details and local context.",
  keywords: [
    keywordOwnership.queerGuide.primary,
    ...keywordOwnership.queerGuide.secondary,
  ],
  alternates: {
    canonical: "/queer-guide",
  },
  openGraph: {
    title: "Queer Travel: Choosing Places That Fit | Queer Atlas",
    description: "Choose queer travel experiences that fit your interests and comfort. Compare places, visiting details and local context.",
    url: "https://www.queeratlas.app/queer-guide",
    siteName: "Queer Atlas",
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "Queer Travel: Choosing Places That Fit | Queer Atlas",
    description: "Choose queer travel experiences that fit your interests and comfort. Compare places, visiting details and local context.",
  },
};

export const revalidate = 600;

const FEATURES = [
  {
    title: "Venue Intelligence",
    text: "Find bars, clubs, saunas, cruising spots, cafes, hotels, and private services through vibe-first descriptions.",
  },
  {
    title: "Community Signal",
    text: "Track what is active now, where energy is moving, and where members are currently checking in.",
  },
  {
    title: "Culture + Context",
    text: "Use rights, safety, and social context before you plan a night, not after a bad surprise.",
  },
];

const PLANNING_AXES = [
  "Identity fit: choose venues that match your social comfort and expression style.",
  "Time fit: align opening hours and event windows to avoid dead transitions.",
  "Location fit: chain nearby neighborhoods to reduce transport friction.",
  "Energy fit: start softer, then move toward your desired late-night intensity.",
];

const faqs = [
  {
    question: "How is this queer guide different from a normal city list?",
    answer:
      "It prioritizes vibe clarity, community signal, and cultural context so people can make better decisions, faster.",
  },
  {
    question: "Does Queer Atlas include safety and rights context?",
    answer:
      "Yes. The platform combines city scene intelligence with world news and local signal to support informed planning.",
  },
  {
    question: "Can I use this queer guide for trip planning?",
    answer:
      "Yes. Save favorites, check date-matching events, and build route logic from first meetup to final venue.",
  },
  {
    question: "Is this page relevant for locals too?",
    answer:
      "Absolutely. Locals use it to monitor scene shifts, discover new venues, and contribute fresh signal back to the city.",
  },
];

export default async function QueerGuidePage() {
  const editorial = await getPublishedEditorialRecord("guide:queer-guide", {
    ...GUIDE_EDITORIAL_META.queerGuide,
    author: EDITORIAL_TEAM,
  });
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": "https://www.queeratlas.app/queer-guide#article",
    headline: "Queer Travel: Choosing Places That Fit",
    url: "https://www.queeratlas.app/queer-guide",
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
      { "@type": "ListItem", position: 2, name: "Queer Guide", item: "https://www.queeratlas.app/queer-guide" },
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
        <section className="rounded-[32px] border border-white/10 bg-[radial-gradient(circle_at_14%_8%,rgba(16,185,129,0.14),transparent_28%),radial-gradient(circle_at_88%_18%,rgba(167,139,250,0.12),transparent_30%),linear-gradient(160deg,rgba(20,20,20,0.96),rgba(10,10,10,0.99))] p-8 shadow-[0_30px_90px_rgba(0,0,0,0.45)]">
          <p className="text-xs uppercase tracking-[0.3em] text-white/45">Queer Atlas Editorial Guide</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em]">Queer travel: choosing places that fit</h1>
          <p className="mt-4 max-w-4xl text-sm leading-7 text-white/78 sm:text-[15px]">
            Think about who a space is for, how you want to spend your time and which visiting details matter to you. Use the individual listings to check those details. For the full trip-planning overview, start with the <Link href="/lgbtq-travel-guide" className="text-cyan-200 underline underline-offset-4">LGBTQ+ travel guide</Link>.
          </p>
          <p className="mt-3 max-w-4xl text-sm leading-7 text-white/68">
            If safety-fit is your priority, begin with the <Link href="/topics/safety" className="text-emerald-200 underline decoration-emerald-200/50 underline-offset-4 hover:text-emerald-100">safety topic hub</Link> and compare with{" "}
            <Link href="/topics/community" className="text-violet-200 underline decoration-violet-200/50 underline-offset-4 hover:text-violet-100">community-led nightlife hubs</Link> before picking a city route.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/cities" className="rounded-full border border-emerald-200/24 bg-emerald-200/10 px-4 py-2 text-sm text-emerald-100 transition hover:border-emerald-200/40">
              Browse queer cities
            </Link>
            <Link href="/community" className="rounded-full border border-violet-200/24 bg-violet-200/10 px-4 py-2 text-sm text-violet-100 transition hover:border-violet-200/40">
              Open community
            </Link>
            <Link href="/messages" className="rounded-full border border-white/16 bg-white/6 px-4 py-2 text-sm text-white/80 transition hover:border-white/30 hover:text-white">
              Open inbox signal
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

        <section className="mt-8 grid gap-4 md:grid-cols-3">
          {FEATURES.map((item) => (
            <article key={item.title} className="rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-5">
              <h2 className="text-lg font-semibold">{item.title}</h2>
              <p className="mt-2 text-sm leading-7 text-white/72">{item.text}</p>
            </article>
          ))}
        </section>

        <section className="mt-8 rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(20,20,20,0.94),rgba(10,10,10,0.98))] p-6">
          <h2 className="text-xl font-semibold tracking-[-0.01em]">Four Axes For Better Queer Trip Decisions</h2>
          <ul className="mt-3 grid gap-2 text-sm leading-7 text-white/72 md:grid-cols-2">
            {PLANNING_AXES.map((item) => (
              <li key={item} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/64">
            <Link href="/gay-guide" className="rounded-full border border-white/14 bg-white/6 px-3 py-1 transition hover:border-white/30 hover:text-white">
              Compare gay guide
            </Link>
            <Link href="/lgbtq-travel-guide" className="rounded-full border border-white/14 bg-white/6 px-3 py-1 transition hover:border-white/30 hover:text-white">
              Compare LGBTQ+ travel guide
            </Link>
            <Link href="/now" className="rounded-full border border-white/14 bg-white/6 px-3 py-1 transition hover:border-white/30 hover:text-white">
              Read world news
            </Link>
          </div>
          <p className="mt-3 text-sm leading-7 text-white/66">
            Fast examples: <Link href="/new_york/discover/queer-safe-areas" className="text-emerald-200 underline decoration-emerald-200/50 underline-offset-4 hover:text-emerald-100">queer safe areas in New York</Link>,{" "}
            <Link href="/madrid/discover/lesbian-nightlife" className="text-violet-200 underline decoration-violet-200/50 underline-offset-4 hover:text-violet-100">lesbian nightlife in Madrid</Link>, and{" "}
            <Link href="/berlin/discover/safest-queer-bars" className="text-white/90 underline decoration-white/40 underline-offset-4 hover:text-white">safest queer bars in Berlin</Link>.
          </p>
        </section>

        <section className="mt-8 rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(20,20,20,0.94),rgba(10,10,10,0.98))] p-6">
          <h2 className="text-xl font-semibold tracking-[-0.01em]">Queer Guide FAQ</h2>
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
