import { cityPath } from "../cityRouting.js";
import { localePath } from "./localizedSeo.js";

const VENUE_TOPICS = { hotel: "queer-hotels", sauna: "gay-sauna-guide", bar: "queer-bars", club: "queer-clubs", cafe: "queer-cafes" };
export function venueCategoryTopic(type = "") {
  return VENUE_TOPICS[String(type).toLowerCase()] || null;
}
export function venueCategoryPath(city, type, locale = "en") {
  const topic = venueCategoryTopic(type);
  return localePath(`${cityPath(city)}/${topic ? `discover/${topic}` : "directory"}`, locale);
}

const RELATED = {
  "queer-hotels": ["queer-safe-areas", "queer-cafes"],
  "queer-bars": ["lesbian-nightlife", "queer-clubs", "queer-cafes"],
  "queer-clubs": ["queer-bars", "queer-techno-clubs", "events-tonight"],
  "lesbian-nightlife": ["queer-bars", "queer-events-this-week", "queer-cafes"],
  "gay-sauna-guide": ["queer-travel-safety", "queer-hotels"],
  "queer-cafes": ["queer-friendly-coworking", "queer-bars", "queer-safe-areas"],
  "events-tonight": ["drag-shows-tonight", "queer-events-this-week", "queer-clubs"],
  "queer-events-this-week": ["events-tonight", "drag-shows-tonight", "queer-hotels"],
  "drag-shows-tonight": ["events-tonight", "queer-events-this-week", "queer-bars"],
  "queer-techno-clubs": ["queer-clubs", "underground-queer-nightlife", "events-tonight"],
  "underground-queer-nightlife": ["queer-techno-clubs", "queer-clubs", "queer-events-this-week"],
  "queer-rooftop-bars": ["queer-bars", "queer-cafes"],
  "queer-friendly-coworking": ["queer-cafes", "queer-safe-areas"],
  "queer-travel-safety": ["queer-safe-areas", "safest-queer-bars"],
  "queer-safe-areas": ["queer-travel-safety", "queer-hotels", "safest-queer-bars"],
  "safest-queer-bars": ["queer-travel-safety", "queer-safe-areas", "queer-bars"],
};
export function relatedCategoryKeys(topic) { return RELATED[topic] || []; }

export function cityTopicHeading(title, cityName, locale = "en") {
  const preposition = { en: "in", de: "in", es: "en", fr: "à", pt: "em" }[locale] || "in";
  return `${title} ${preposition} ${cityName}`;
}
export function shortSearchDescription(value = "", limit = 165) {
  const text = String(value).replace(/\s+/g, " ").trim();
  return text.length <= limit ? text : `${text.slice(0, limit - 1).replace(/\s+\S*$/, "")}…`;
}

export function localizedIntentHref(href, locale = "en") {
  if (!String(href).startsWith("/")) return href;
  const index = href.search(/[?#]/);
  return index < 0 ? localePath(href, locale) : localePath(href.slice(0, index), locale) + href.slice(index);
}

export function eventDateLabel(event, locale = "en") {
  const start = String(event?.startDate || event?.start_date || event?.date || "").slice(0, 10);
  const end = String(event?.endDate || event?.end_date || start).slice(0, 10);
  const format = (date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
    const parsed = new Date(`${date}T12:00:00Z`);
    return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date ? "" : new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(parsed);
  };
  const first = format(start);
  const last = format(end);
  return first && last && end !== start ? `${first} – ${last}` : first;
}
