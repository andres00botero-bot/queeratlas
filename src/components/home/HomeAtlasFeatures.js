"use client";

import Link from "next/link";
import { ArrowUpRight, Bookmark, BookOpen, Compass, UsersRound } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { getHomeAtlasFeaturesCopy } from "@/lib/i18n/homeAtlasFeatures";
import styles from "./HomeAtlasFeatures.module.css";

const FEATURES = [
  { key: "atlas", icon: Bookmark, href: "/favorites" },
  { key: "community", icon: UsersRound, href: "/community" },
  { key: "dictionary", icon: BookOpen, href: "/dictionary" },
  { key: "collections", icon: Compass, href: "/now/collections" },
];

export default function HomeAtlasFeatures({ onAction }) {
  const { locale } = useLocale();
  const copy = getHomeAtlasFeaturesCopy(locale);
  return (
    <section className={styles.section} aria-labelledby="atlas-features-title" data-home-section="atlas-features">
      <header className={styles.header}>
        <h2 id="atlas-features-title" className="qa-h2">{copy.title}</h2>
        <p>{copy.description}</p>
      </header>
      <div className={styles.grid}>
        {FEATURES.map(({ key, icon: Icon, href }) => {
          const item = copy[key];
          return (
            <article key={key} className={`${styles.card} ${styles[key]}`}>
              <span className={styles.icon}><Icon size={23} strokeWidth={1.7} aria-hidden="true" /></span>
              <div className={styles.content}>
                <h3>{item.name}</h3>
                <p className={styles.tagline}>{item.tagline}</p>
                <p className={styles.description}>{item.description}</p>
                <Link href={toLocalePath(href, locale)} prefetch={false} className={styles.action}
                  onClick={key === "atlas" && onAction ? (event) => { event.preventDefault(); onAction(); } : undefined}>
                  {item.action}<ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
