"use client";

import { ArrowUpRight, BusFront, ChevronDown, Landmark, Palette, Ship, Utensils } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getCityBusExperience, getCityExperiences, getExperienceAffiliateLink } from "@/lib/cityExperiences";
import { getCityExperiencesCopy } from "@/lib/i18n/cityExperiences";
import { trackKpiEvent } from "@/lib/analytics";
import styles from "./CityExperiencesPanel.module.css";

const ICONS = { art: Palette, food: Utensils, history: Landmark, sightseeing: Ship };
const DETAILS = { en: "About this experience", es: "Sobre esta experiencia", fr: "À propos de cette expérience", de: "Über dieses Erlebnis", pt: "Sobre esta experiência" };
const BUS_COPY = {
  en: ["See the city by hop-on/hop-off bus", "Check stops, operating hours and pass duration."],
  es: ["Recorre la ciudad en autobús turístico", "Comprueba las paradas, los horarios y la duración del pase."],
  fr: ["Découvrez la ville en bus à arrêts multiples", "Vérifiez les arrêts, les horaires et la durée du pass."],
  de: ["Entdecke die Stadt mit dem Hop-on/Hop-off-Bus", "Prüfe Haltestellen, Betriebszeiten und Gültigkeit des Passes."],
  pt: ["Descubra a cidade de autocarro turístico", "Confirme as paragens, os horários e a duração do passe."],
};
const SEASONAL_BUS_COPY = {
  en: "Seasonal service — check operating dates, stops and pass duration.",
  es: "Servicio de temporada: comprueba las fechas, las paradas y la duración del pase.",
  fr: "Service saisonnier : vérifiez les dates, les arrêts et la durée du pass.",
  de: "Saisonbetrieb: Prüfe Betriebsdaten, Haltestellen und Gültigkeit des Passes.",
  pt: "Serviço sazonal: confirme as datas, as paragens e a duração do passe.",
};
const BUS_ACCESS_COPY = {
  en: "This listing is not wheelchair accessible; check access with the provider before booking.",
  es: "Esta oferta no es accesible en silla de ruedas; consulta el acceso con el operador antes de reservar.",
  fr: "Cette offre n’est pas accessible en fauteuil roulant ; vérifiez l’accès auprès du prestataire avant de réserver.",
  de: "Dieses Angebot ist nicht rollstuhlgerecht; kläre den Zugang vor der Buchung mit dem Anbieter.",
  pt: "Esta oferta não é acessível a cadeiras de rodas; confirme o acesso com o operador antes de reservar.",
};

export default function CityExperiencesPanel({ city }) {
  const { locale } = useLocale();
  const experiences = getCityExperiences(city);
  if (!experiences.length) return null;
  const copy = getCityExperiencesCopy(locale, city);
  const bus = getCityBusExperience(city);
  const busCopy = BUS_COPY[locale] || BUS_COPY.en;
  const busNote = bus?.seasonal ? (SEASONAL_BUS_COPY[locale] || SEASONAL_BUS_COPY.en) : bus?.notWheelchairAccessible ? (BUS_ACCESS_COPY[locale] || BUS_ACCESS_COPY.en) : busCopy[1];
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
      {bus && <a className={styles.busLink} href={getExperienceAffiliateLink(city, bus.id, locale)} target="_blank" rel="sponsored noopener noreferrer" onClick={() => trackKpiEvent("affiliate_click", { city, targetType: "experience", targetId: bus.id, meta: { partner: "booking_com", placement: "city_sightseeing_bus", locale } })}><BusFront size={21} aria-hidden="true" /><span className={styles.busLabel}><strong>{copy.busTitle || busCopy[0]}</strong><span>{busNote}</span></span><span className={styles.busProvider}>Booking.com <ArrowUpRight size={16} aria-hidden="true" /></span></a>}
      <footer className={styles.footer}><p>{copy.bookingNote}</p><p>{copy.support}</p></footer>
    </section>
  );
}
