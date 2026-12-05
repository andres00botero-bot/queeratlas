"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarPlus, Check, LoaderCircle } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useJoinRedirect } from "@/features/city/useJoinRedirect";
import { CALENDAR_FAVORITES_CHANGED, calendarEventFavoriteId, calendarEventHref, eventCalendarDate, loadCalendarEventFavorites, publishCalendarEventSave, saveCalendarEvent } from "@/lib/calendarEventSaves";

const COPY = {
  en: { add: "Add to calendar", saved: "In your calendar", saving: "Adding…", unknown: "Date unconfirmed", error: "Could not add this event. Try again." },
  es: { add: "Añadir al calendario", saved: "En tu calendario", saving: "Añadiendo…", unknown: "Fecha sin confirmar", error: "No se pudo añadir el evento. Inténtalo de nuevo." },
  fr: { add: "Ajouter au calendrier", saved: "Dans votre calendrier", saving: "Ajout…", unknown: "Date non confirmée", error: "Impossible d’ajouter cet événement. Réessayez." },
  de: { add: "Zum Kalender hinzufügen", saved: "In deinem Kalender", saving: "Wird hinzugefügt…", unknown: "Datum unbestätigt", error: "Das Event konnte nicht hinzugefügt werden. Versuche es erneut." },
  pt: { add: "Adicionar ao calendário", saved: "No teu calendário", saving: "A adicionar…", unknown: "Data por confirmar", error: "Não foi possível adicionar o evento. Tenta novamente." },
};

export default function AddToCalendarButton({ event, className = "" }) {
  const { user, isLoading } = useAuth();
  const { locale } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { redirectToJoinWithReturnTarget } = useJoinRedirect({ pathname, router });
  const owner = user?.id || "";
  const favoriteId = calendarEventFavoriteId(event);
  const identity = `${owner}:${favoriteId}`;
  const currentIdentity = useRef(identity);
  useEffect(() => { currentIdentity.current = identity; }, [identity]);
  const pending = useRef(false);
  const [state, setState] = useState({ identity: "", saved: false, saving: false, error: false });
  const current = state.identity === identity ? state : { saved: false, saving: false, error: false };
  const copy = COPY[locale] || COPY.en;
  const date = eventCalendarDate(event);

  useEffect(() => {
    if (!owner || !favoriteId) return;
    let active = true;
    let changedSinceRead = false;
    loadCalendarEventFavorites(owner).then((result) => {
      if (active && !changedSinceRead && result.ok) setState((previous) => previous.identity === identity && (previous.saving || previous.error) ? previous : { identity, saved: result.favoriteIds.includes(favoriteId), saving: false, error: false });
    });
    const changed = ({ detail }) => {
      if (detail?.userId === owner && detail?.favoriteId === favoriteId) {
        changedSinceRead = true;
        setState({ identity, saved: Boolean(detail.saved), saving: false, error: false });
      }
    };
    window.addEventListener(CALENDAR_FAVORITES_CHANGED, changed);
    return () => { active = false; window.removeEventListener(CALENDAR_FAVORITES_CHANGED, changed); };
  }, [owner, favoriteId, identity]);

  const click = async (clickEvent) => {
    clickEvent.stopPropagation();
    if (!date || !favoriteId || pending.current || isLoading) return;
    if (!owner) {
      redirectToJoinWithReturnTarget(`${window.location.pathname}${window.location.search}${window.location.hash}`);
      return;
    }
    if (current.saved) { router.push(calendarEventHref(event, locale)); return; }
    pending.current = true;
    setState({ identity, saved: false, saving: true, error: false });
    try {
      const result = await saveCalendarEvent(event, owner);
      if (currentIdentity.current !== identity) return;
      setState({ identity, saved: result.ok, saving: false, error: !result.ok });
      if (result.ok) publishCalendarEventSave(event, owner);
    } finally { pending.current = false; }
  };
  const busy = current.saving;
  const Icon = busy ? LoaderCircle : current.saved ? Check : CalendarPlus;
  return (
    <span className="inline-flex max-w-full flex-col items-start gap-1">
      <button type="button" onKeyDown={(event) => event.stopPropagation()} onClick={click} disabled={isLoading || busy || !date || !favoriteId} aria-busy={busy} className={`qa-action qa-city-cta-secondary inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-white/12 bg-white/6 px-4 py-2 text-xs font-semibold text-white/80 disabled:opacity-60 ${className}`}>
        <Icon size={15} aria-hidden="true" className={busy ? "animate-spin motion-reduce:animate-none" : ""} />
        <span>{!date ? copy.unknown : busy ? copy.saving : current.saved ? `${copy.saved} ✓` : copy.add}</span>
      </button>
      {current.error && <span role="alert" className="max-w-64 text-xs text-rose-200">{copy.error}</span>}
    </span>
  );
}
