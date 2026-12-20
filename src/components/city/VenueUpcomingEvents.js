"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, CalendarDays, Plus } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { resolveAdminAccess } from "@/lib/adminAccess";
import { supportsVenueEvents, upcomingVenueEvents } from "@/lib/venueEvents";
import { venueEventsCopy } from "@/lib/i18n/venueEvents";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { cityPath, citySelectionPath } from "@/lib/cityRouting";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import styles from "./VenueUpcomingEvents.module.css";

export default function VenueUpcomingEvents({ venue, events, isAdmin: explicitAdmin }) {
  const { locale } = useLocale();
  const { user } = useAuth();
  const c = venueEventsCopy(locale);
  const enabled = supportsVenueEvents(venue);
  const [inventory, setInventory] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [expansion, setExpansion] = useState(null);
  useEffect(() => {
    if (!enabled || explicitAdmin !== undefined || !user?.id) return;
    let active = true;
    resolveAdminAccess({ email: user.email }).then(result => { if (active) setAdmin({ userId: user.id, allowed: result.isAdmin }); });
    return () => { active = false; };
  }, [enabled, explicitAdmin, user?.id, user?.email]);
  useEffect(() => {
    if (!enabled || events !== undefined) return;
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    supabase.from("events").select("id,name,city,date,start_date,end_date,event_status,location,ambassador_venue_id,venue_link_disabled")
      .eq("city", venue.city).or(`end_date.gte.${today},and(end_date.is.null,date.gte.${today})`).order("date", { ascending: true }).limit(1000)
      .then(({ data, error }) => { if (active) setInventory({ venueId: venue.id, attempt, data: data || [], error: Boolean(error) }); })
      .catch(() => { if (active) setInventory({ venueId: venue.id, attempt, data: [], error: true }); });
    return () => { active = false; };
  }, [enabled, events, venue?.id, venue?.city, attempt]);
  if (!enabled) return null;
  const limit = expansion?.venueId === venue.id ? expansion.limit : 3;
  const current = inventory?.venueId === venue.id && inventory?.attempt === attempt ? inventory : null;
  const loading = events === undefined && !current;
  const rows = upcomingVenueEvents(events || current?.data || [], venue);
  const canAdd = explicitAdmin ?? (admin?.userId === user?.id && admin?.allowed);
  const createHref = toLocalePath(`${cityPath(venue.city)}?contribute=event&eventVenue=${encodeURIComponent(venue.id)}&section=events`, locale);
  const date = event => {
    const raw = event.start_date || event.date;
    const parsed = new Date(`${String(raw).slice(0, 10)}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? String(raw || "") : parsed.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
  };
  return <section className={styles.panel} aria-label={`${c.title} · ${venue.name}`}>
    <header className={styles.header}><h3><CalendarDays size={16} aria-hidden="true" />{c.title}</h3></header>
    {loading ? <p className={styles.status} role="status">{c.loading}</p> : current?.error ? <div className={styles.status} role="alert">{c.error}<button className={styles.more} onClick={() => setAttempt(value => value + 1)}>{c.retry}</button></div> : rows.length ? <ul className={styles.list}>
      {rows.slice(0, limit).map(event => <li key={event.id}><Link href={toLocalePath(citySelectionPath(venue.city, { eventId: event.id }), locale)} prefetch={false}><span className={styles.date}>{date(event)}</span><span className={styles.name}>{event.name}</span><ArrowUpRight size={17} aria-hidden="true" /></Link></li>)}
    </ul> : <p className={styles.status}>{c.empty}</p>}
    <div className={styles.footer}>{rows.length > limit && <button className={styles.more} onClick={() => setExpansion({ venueId: venue.id, limit: limit + 3 })}>{c.more}</button>}{canAdd && <Link className={styles.add} href={createHref} prefetch={false}><Plus size={14} aria-hidden="true" />{c.add}</Link>}</div>
  </section>;
}
