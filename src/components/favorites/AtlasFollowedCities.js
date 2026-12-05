"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, MapPin, Plus } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getAtlasCopy } from "@/lib/i18n/atlasCollections";
import { cityCoreConfig } from "@/lib/cityCore";
import { cityPath, citySelectionPath } from "@/lib/cityRouting";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import styles from "./AtlasCollections.module.css";

function label(city) {
  return String(cityCoreConfig[city]?.title || cityCoreConfig[city.replaceAll("-", "_")]?.title || city.replaceAll("-", " ")).replace(/^Queer\s+/i, "");
}

export default function AtlasFollowedCities({ store, previewEvents = null }) {
  const { locale } = useLocale();
  const copy = getAtlasCopy(locale);
  const cities = store.data.followedCities || [];
  const signature = cities.join(",");
  const [results, setResults] = useState({ signature: "", eventsByCity: {}, failedCities: [] });
  const [retry, setRetry] = useState(0);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const available = useMemo(() => Object.keys(cityCoreConfig).map((city) => city.replaceAll("_", "-")).filter((city, i, all) => all.indexOf(city) === i).sort((a, b) => label(a).localeCompare(label(b), locale)), [locale]);
  const busy = store.loading || store.saving || store.unavailable || Boolean(store.error);
  useEffect(() => {
    if (!signature || previewEvents) return;
    const controller = new AbortController();
    void fetch("/api/atlas/city-events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cities: signature.split(",") }), signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("preview_unavailable");
      const data = await response.json();
      if (!controller.signal.aborted) setResults({ signature, ...data });
    }).catch(() => { if (!controller.signal.aborted) setResults({ signature, eventsByCity: {}, failedCities: signature.split(",") }); });
    return () => controller.abort();
  }, [signature, previewEvents, retry]);
  const current = previewEvents ? { eventsByCity: previewEvents, failedCities: [] } : results.signature === signature ? results : null;
  const follow = async (event) => {
    event.preventDefault();
    if (!draft || busy || cities.length >= 24) return;
    if (await store.updateDocument({ ...store.data, followedCities: [...new Set([...cities, draft])] })) { setDraft(""); setAdding(false); }
  };

  return <section className={styles.followed} aria-labelledby="atlas-your-cities"><div className={styles.row}><div><p className={styles.eyebrow}>MY ATLAS</p><h3 id="atlas-your-cities">{copy.yourCities}</h3></div><button className={styles.textButton} disabled={busy || cities.length >= 24} onClick={() => setAdding((value) => !value)}><Plus size={16} aria-hidden="true" />{copy.addCity}</button></div><p className={styles.citiesIntro}>{copy.citiesIntro}</p>
    {adding && <form className={styles.cityForm} onSubmit={follow}><label><span className={styles.srOnly}>{copy.chooseCity}</span><select required value={draft} onChange={(event) => setDraft(event.target.value)}><option value="">{copy.chooseCity}</option>{available.filter((city) => !cities.includes(city)).map((city) => <option value={city} key={city}>{label(city)}</option>)}</select></label><button className={styles.primary} disabled={busy || !draft}>{copy.followCity}</button><button type="button" className={styles.textButton} onClick={() => setAdding(false)}>{copy.cancel}</button></form>}
    {!cities.length ? <div className={styles.cityEmpty}><MapPin size={20} aria-hidden="true" /><p>{copy.noFollowedCities}</p><Link className={styles.textButton} href={toLocalePath("/cities", locale)}>{copy.explore}<ArrowUpRight size={15} aria-hidden="true" /></Link></div> : <div className={styles.cityCards}>{cities.map((city) => <article key={city} className={styles.cityCard}><div className={styles.row}><Link className={styles.cityTitle} href={toLocalePath(cityPath(city), locale)}><MapPin size={19} aria-hidden="true" /><h4>{label(city)}</h4></Link><button className={styles.following} disabled={busy} onClick={() => store.updateDocument({ ...store.data, followedCities: cities.filter((key) => key !== city) })} aria-label={`${copy.unfollowCity} · ${label(city)}`} title={copy.unfollowCity}><Check size={14} aria-hidden="true" /><span>{copy.followingCity}</span></button></div>
      {!current ? <p className={styles.quiet} role="status">{copy.loading}</p> : current.failedCities.includes(city) ? <p className={styles.quiet}>{copy.cityEventsError} <button className={styles.textButton} onClick={() => setRetry((value) => value + 1)}>{copy.retry}</button></p> : current.eventsByCity[city]?.length ? <div className={styles.cityAgenda}>{current.eventsByCity[city].map((event) => <Link key={event.id} href={toLocalePath(citySelectionPath(city, { eventId: event.id }), locale)}><time dateTime={event.date}>{new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(`${String(event.date).slice(0, 10)}T12:00:00`))}</time><span>{event.name}</span><ArrowUpRight size={14} aria-hidden="true" /></Link>)}</div> : <p className={styles.cityNoEvents}>{copy.noCityEvents}</p>}
      <Link className={styles.textButton} href={toLocalePath(cityPath(city), locale)}>{copy.cityGuide}<ArrowUpRight size={15} aria-hidden="true" /></Link>
    </article>)}</div>}
  </section>;
}
