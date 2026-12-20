"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, MapPin, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { resolveAdminAccess } from "@/lib/adminAccess";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { eventBelongsToVenue } from "@/lib/venueEvents";
import { eventVenueLinkCopy } from "@/lib/i18n/eventVenueLink";

export default function EventVenueLink({ event, isAdmin }) {
  const { user } = useAuth();
  const [access, setAccess] = useState(null);
  useEffect(() => {
    if (isAdmin !== undefined || !user?.id) return;
    let active = true;
    resolveAdminAccess({ email: user.email }).then(result => {
      if (active) setAccess({ userId: user.id, allowed: result.isAdmin });
    }).catch(() => {});
    return () => { active = false; };
  }, [isAdmin, user?.id, user?.email]);
  const allowed = isAdmin ?? (access?.userId === user?.id && access?.allowed);
  if (!allowed || !user?.id) return null;
  return <VenueLinkEditor key={`${user.id}:${event.id}`} event={event} />;
}

async function authorizedFetch(url, options = {}) {
  const { data } = await supabase.auth.getSession();
  if (!data.session?.access_token) throw new Error("unauthorized");
  const response = await fetch(url, { ...options, cache: "no-store", headers: {
    "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}`,
  } });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "request-failed");
  return result;
}

function VenueLinkEditor({ event }) {
  const { locale } = useLocale();
  const c = eventVenueLinkCopy(locale);
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [inventory, setInventory] = useState(null);
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    authorizedFetch(`/api/admin/events/venue?eventId=${encodeURIComponent(event.id)}`, { signal: controller.signal })
      .then(result => {
        if (controller.signal.aborted) return;
        setInventory(result);
        const venue = result.venues.find(item => eventBelongsToVenue(result.event, item));
        setSelected(venue ? String(venue.id) : "");
      }).catch(failure => {
        if (!controller.signal.aborted) setError(failure.message === "unauthorized" ? c.session : failure.message === "event-not-found" ? c.missing : c.error);
      });
    return () => controller.abort();
  }, [open, event.id, attempt, c]);
  const save = async venueId => {
    if (saving) return;
    setSaving(true); setError(""); setMessage("");
    try {
      const result = await authorizedFetch("/api/admin/events/venue", { method: "POST", body: JSON.stringify({ eventId: event.id, venueId }) });
      setInventory(current => ({ ...current, event: result.event }));
      setSelected(venueId === null ? "" : String(venueId));
      setMessage(venueId === null ? c.removed : c.success);
      window.dispatchEvent(new CustomEvent("qa:event-venue-linked", { detail: result.event }));
      router.refresh();
    } catch (failure) { setError(failure.message === "unauthorized" ? c.session : c.saveError); }
    finally { setSaving(false); }
  };
  const current = inventory?.event || event;
  const venues = inventory?.venues || [];
  const needle = search.trim().toLocaleLowerCase(locale);
  const filtered = venues.filter(venue => String(venue.id) === selected || `${venue.name} ${venue.location || ""}`.toLocaleLowerCase(locale).includes(needle));
  const linked = current.ambassador_venue_id != null;
  const canRemove = linked || Boolean(venues.find(venue => eventBelongsToVenue(current, venue)));
  const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-cyan-200/25 bg-cyan-200/[0.07] px-3 text-sm font-semibold text-cyan-100 transition hover:border-cyan-200/50 hover:bg-cyan-200/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 disabled:opacity-50";
  return <div className="mt-3">
    <button type="button" className={button} aria-expanded={open} aria-controls={`${id}-panel`} disabled={saving} onClick={() => { setOpen(value => !value); setError(""); setInventory(null); setSearch(""); setMessage(""); }}>
      <Link2 size={15} aria-hidden="true" />{linked ? c.edit : c.action}
    </button>
    {open && <section id={`${id}-panel`} aria-labelledby={`${id}-title`} className="mt-2 rounded-2xl border border-cyan-200/20 bg-gradient-to-br from-cyan-200/[0.07] to-violet-300/[0.04] p-4">
      <div className="flex items-center justify-between gap-3"><h3 id={`${id}-title`} className="flex items-center gap-2 text-sm font-semibold text-cyan-50"><MapPin size={16} aria-hidden="true" />{c.title}</h3><button type="button" className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-white/65 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan-200" aria-label={c.close} disabled={saving} onClick={() => setOpen(false)}><X size={17} aria-hidden="true" /></button></div>
      <p className="mb-3 text-xs leading-relaxed text-white/65">{c.hint}</p>
      {!inventory && !error && <p role="status" className="text-sm text-cyan-100/80">{c.loading}</p>}
      {inventory && <>
        <label htmlFor={`${id}-search`} className="mb-1 block text-xs text-white/75">{c.search}</label>
        <input id={`${id}-search`} type="search" value={search} disabled={saving} onChange={e => setSearch(e.target.value)} className="mb-2 min-h-11 w-full rounded-xl border border-white/15 bg-[#11101d] px-3 text-sm text-white outline-none focus:border-cyan-200/60" />
        <label htmlFor={`${id}-venue`} className="mb-1 block text-xs text-white/75">{c.choose}</label>
        <select id={`${id}-venue`} value={selected} disabled={saving} onChange={e => setSelected(e.target.value)} className="min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-[#11101d] px-3 text-sm text-white outline-none focus:border-cyan-200/60">
          <option value="">{c.none}</option>{filtered.map(venue => <option key={venue.id} value={String(venue.id)}>{venue.name}{venue.location ? ` · ${venue.location}` : ""}</option>)}
        </select>
        {filtered.length === 0 && <p className="mt-2 text-xs text-white/65">{c.empty}</p>}
        {!linked && selected && !current.venue_link_disabled && <p className="mt-2 text-xs text-cyan-100/70">{c.automatic}</p>}
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={button} disabled={saving || !selected || (linked && String(current.ambassador_venue_id) === selected)} onClick={() => save(selected)}>{saving ? c.saving : c.save}</button>{canRemove && <button type="button" className="min-h-11 rounded-xl px-3 text-sm text-white/65 underline decoration-white/25 underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-200 disabled:opacity-50" disabled={saving} onClick={() => save(null)}>{c.remove}</button>}</div>
      </>}
      {error && <p role="alert" className="mt-3 text-sm text-rose-100">{error}{!inventory && <button type="button" className="ml-2 min-h-11 underline underline-offset-4" onClick={() => { setError(""); setAttempt(value => value + 1); }}>{c.retry}</button>}</p>}
      {message && <p role="status" className="mt-3 text-sm text-cyan-100">{message}</p>}
    </section>}
  </div>;
}
