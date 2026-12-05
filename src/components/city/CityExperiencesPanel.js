"use client";

import { ArrowUpRight, ChevronDown, Landmark, Palette, Utensils } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getCityExperiences, getExperienceAffiliateLink } from "@/lib/cityExperiences";
import { getCityExperiencesCopy } from "@/lib/i18n/cityExperiences";
import { trackKpiEvent } from "@/lib/analytics";
import styles from "./CityExperiencesPanel.module.css";

const ICONS = { art: Palette, food: Utensils, history: Landmark };
const DETAILS = { en: "About this experience", es: "Sobre esta experiencia", fr: "À propos de cette expérience", de: "Über dieses Erlebnis", pt: "Sobre esta experiência" };

export default function CityExperiencesPanel({ city }) {
  const { locale } = useLocale();
  const experiences = getCityExperiences(city);
  if (!experiences.length) return null;
  const copy = getCityExperiencesCopy(locale);
  return (
    <section id="city-experiences" aria-labelledby="city-experiences-title" className={styles.panel}>
      <header className={styles.header}><h2 id="city-experiences-title">{copy.title}</h2><p className={styles.intro}>{copy.intro}</p></header>
      <ul className={styles.list}>
        {experiences.map((experience) => {
          const item = copy[experience.id];
          const Icon = ICONS[experience.category];
          const href = getExperienceAffiliateLink(city, experience.id, locale);
          if (!item || !href) return null;
          return <li key={experience.id}><article className={`${styles.card} ${styles[experience.category] || ""}`}>
            <span className={styles.icon}><Icon size={20} strokeWidth={1.6} aria-hidden="true" /></span>
            <div className={styles.cardTop}><h3>{item.title}</h3><p className={styles.detail}>{item.detail}</p></div>
            <a href={href} target="_blank" rel="sponsored noopener noreferrer" className={styles.action} aria-label={`${copy.action}: ${item.title}`} onClick={() => trackKpiEvent("affiliate_click", { city, targetType: "experience", targetId: experience.id, meta: { partner: "booking_com", placement: "city_experiences", locale } })}><span className={styles.actionLabel}>{copy.action}</span><ArrowUpRight size={16} aria-hidden="true" /></a>
            <details className={styles.details}><summary>{DETAILS[locale] || DETAILS.en}<ChevronDown size={14} aria-hidden="true" /></summary><p className={styles.description}>{item.description}</p><p className={styles.note}>{item.note}</p></details>
          </article></li>;
        })}
      </ul>
      <footer className={styles.footer}><p>{copy.bookingNote}</p><p>{copy.support}</p></footer>
    </section>
  );
}
