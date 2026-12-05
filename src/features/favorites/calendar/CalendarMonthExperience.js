"use client";

import { useMemo, useRef, useState } from "react";
import { Bell, ChevronLeft, ChevronRight, Plus, Search, UserPlus } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getCalendarWorkspaceCopy } from "@/lib/i18n/calendarWorkspace";
import styles from "./CalendarMonthExperience.module.css";

export default function CalendarMonthExperience({
  monthKey, monthCells, entriesByDate, selectedDateKey, todayDateKey, selectedEntries = [],
  itemForm, setItemForm, onMoveMonth, onToday, onSelectDate, onSaveItem,
  onRemovePersonal, onSetEventReminder, onToggleGoing,
  onShowOnMap, onDirections, onEnablePush, pushState, reminderBusy = false,
  onOpenEvent, onAddAtlasEvent, onRemoveEvent, onShareEvent,
  discoveryCities = [], initialCity = "", dataBusy = false, pushAvailable = true,
  digestEnabled = false, digestBusy = false, onToggleDigest, digestTimezone = "", initialEventId = "",
}) {
  const { locale } = useLocale();
  const c = getCalendarWorkspaceCopy(locale);
  const [panel, setPanel] = useState("day");
  const [selection, setSelection] = useState(null);
  const [city, setCity] = useState(initialCity);
  const [search, setSearch] = useState("");
  const [discovery, setDiscovery] = useState(null);
  const [finding, setFinding] = useState(false);
  const [busy, setBusy] = useState("");
  const [feedback, setFeedback] = useState("");
  const requestId = useRef(0);
  const monthLabel = useMemo(() => new Date(`${monthKey}-01T12:00:00`).toLocaleDateString(locale, { month: "long", year: "numeric" }), [locale, monthKey]);
  const dayLabel = new Date(`${selectedDateKey}T12:00:00`).toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" });
  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, index) => new Date(2026, 0, 5 + index).toLocaleDateString(locale, { weekday: "short" })), [locale]);
  // Resolve details from confirmed parent data so reminders and going state cannot go stale.
  const activeEntry = selection?.routeId === initialEventId ? (selection.date === selectedDateKey ? selectedEntries.find((entry) => entry.id === selection.id) : null) : selectedEntries.find((entry) => entry.kind === "event" && String(entry.sourceId) === String(initialEventId));
  const results = discovery?.date === selectedDateKey && discovery?.city === city && discovery?.search === search.trim() ? discovery.events : null;

  function selectDay(date) {
    onSelectDate(date);
    setSelection({ routeId: initialEventId, id: null, date: selectedDateKey });
    setPanel("day");
    setFeedback("");
  }
  function selectEntry(entry, date = selectedDateKey) {
    onSelectDate(date);
    setSelection({ routeId: initialEventId, id: entry.id, date });
    setPanel("day");
    setFeedback("");
  }
  function openPrivate() {
    setItemForm((current) => ({ ...current, date: selectedDateKey || todayDateKey }));
    setPanel("private");
    setFeedback("");
  }
  async function act(key, callback, confirmed) {
    if (busy) return;
    setBusy(key);
    setFeedback("");
    try {
      const result = await callback();
      if (result === false) setFeedback(c.failure);
      else if (result === true && confirmed) confirmed();
    } catch { setFeedback(c.failure); }
    finally { setBusy(""); }
  }
  async function findEvents(event) {
    event.preventDefault();
    if (!city || finding) return;
    const id = ++requestId.current;
    const date = selectedDateKey;
    const query = search.trim();
    setFinding(true);
    setFeedback("");
    setDiscovery(null);
    try {
      const response = await fetch("/api/atlas/calendar-events", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city, date, search: query }), signal: AbortSignal.timeout(15000),
      });
      const body = await response.json();
      if (!response.ok || body.error || !Array.isArray(body.events)) throw new Error("discovery_failed");
      if (id === requestId.current) setDiscovery({ date, city, search: query, events: body.events });
    } catch { if (id === requestId.current) setFeedback(c.searchFailure); }
    finally { if (id === requestId.current) setFinding(false); }
  }
  function dayKeyboard(event, index) {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -(index % 7), End: 6 - (index % 7) }[event.key];
    if (offset === undefined) return;
    const next = monthCells[index + offset];
    if (!next) return;
    event.preventDefault();
    selectDay(next.dateKey);
    event.currentTarget.closest(`.${styles.grid}`).querySelector(`[data-date="${next.dateKey}"]`)?.focus();
  }
  const disabled = Boolean(busy || dataBusy);
  return (
    <div className={styles.workspace}>
      <section className={styles.month} aria-label={monthLabel} aria-busy={dataBusy}>
        <header className={styles.header}>
          <h3>{monthLabel}</h3>
          <div className={styles.navigation}>
            <button type="button" onClick={() => onMoveMonth(-1)} aria-label={c.previous}><ChevronLeft size={18} /></button>
            <button type="button" onClick={onToday}>{c.today}</button>
            <button type="button" onClick={() => onMoveMonth(1)} aria-label={c.next}><ChevronRight size={18} /></button>
          </div>
        </header>
        <div className={styles.weekdays} aria-hidden="true">{weekdays.map((day, i) => <span key={i}>{day}</span>)}</div>
        <div className={styles.grid}>
          {monthCells.map((day, index) => {
            const entries = entriesByDate.get(day.dateKey) || [];
            const selected = day.dateKey === selectedDateKey;
            const today = day.dateKey === todayDateKey;
            return <div key={day.dateKey} className={`${styles.cell} ${!day.isCurrentMonth ? styles.outside : ""} ${selected ? styles.selected : ""}`}>
              <button type="button" data-date={day.dateKey} onKeyDown={(event) => dayKeyboard(event, index)} onClick={() => selectDay(day.dateKey)} aria-pressed={selected} aria-current={today ? "date" : undefined} aria-label={`${new Date(`${day.dateKey}T12:00:00`).toLocaleDateString(locale, { dateStyle: "full" })}, ${entries.length} ${c.planCount}`} className={`${styles.dayButton} ${today ? styles.today : ""}`}>
                <span>{day.dayNumber}</span>
              </button>
              <div className={styles.chips}>{entries.slice(0, 3).map((entry) => <button key={entry.id} type="button" className={`${styles.chip} ${entry.kind === "personal" ? styles.privateChip : ""}`} onClick={() => selectEntry(entry, day.dateKey)} title={`${entry.title} · ${entry.time || c.unknownTime}`}><span>{entry.time || "—"}</span><strong>{entry.title}</strong></button>)}</div>
              {entries.length > 3 && <button type="button" className={styles.more} onClick={() => selectDay(day.dateKey)}>+{entries.length - 3} {c.more}</button>}
            </div>;
          })}
        </div>
        <div className={styles.legend}><span>{c.events}</span><span>{c.personal}</span></div>
      </section>

      <aside className={styles.panel} aria-label={c.day}>
        <header className={styles.panelHeader}><p>{c.day}</p><h3>{dayLabel}</h3></header>
        <div className={styles.tools}>
          <button type="button" className={styles.primary} onClick={openPrivate}><Plus size={16} />{c.add}</button>
          <button type="button" onClick={() => { setPanel("discover"); setFeedback(""); }}><Search size={16} />{c.discover}</button>
          <button type="button" onClick={() => { setPanel("notifications"); setFeedback(""); }}><Bell size={16} />{c.notifications}<span className={styles.state}>{pushState === "enabled" ? c.enabled : c.disabled}</span></button>
        </div>

        <div className={styles.context}>
          {panel !== "day" && <button type="button" className={styles.back} onClick={() => { setPanel("day"); setFeedback(""); }}><ChevronLeft size={14} />{c.back}</button>}
          {panel === "private" && <form className={styles.form} onSubmit={(event) => { event.preventDefault(); act("private", () => onSaveItem(event), () => setPanel("day")); }}>
            <h4>{c.privateEvent}</h4>
            {[{ key: "title", label: c.title, required: true }, { key: "date", label: c.date, type: "date", required: true }, { key: "time", label: `${c.time} (${c.optional})`, type: "time" }, { key: "city", label: `${c.city} (${c.optional})` }].map((field) => <label key={field.key}>{field.label}<input required={field.required} type={field.type || "text"} value={itemForm[field.key] || ""} onChange={(event) => setItemForm((current) => ({ ...current, [field.key]: event.target.value }))} /></label>)}
            <label>{c.notes} ({c.optional})<textarea value={itemForm.notes || ""} onChange={(event) => setItemForm((current) => ({ ...current, notes: event.target.value }))} /></label>
            <button type="submit" className={styles.primary} disabled={disabled}>{busy === "private" ? c.saving : c.save}</button>
          </form>}

          {panel === "discover" && <><form className={styles.form} onSubmit={findEvents}>
            <h4>{c.discover}</h4>
            <label>{c.city}<select required value={city} onChange={(event) => setCity(event.target.value)}><option value="">{c.chooseCity}</option>{discoveryCities.map((option) => <option key={option.key} value={option.key}>{option.name}</option>)}</select></label>
            <label>{c.date}<input required type="date" value={selectedDateKey} onChange={(event) => onSelectDate(event.target.value)} /></label>
            <label>{c.search}<input value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} /></label>
            <button type="submit" className={styles.primary} disabled={finding || !city}>{finding ? c.loading : c.find}</button>
          </form>
          <div className={styles.results} aria-live="polite">{results?.length === 0 && <p className={styles.muted}>{c.noResults}</p>}{results?.map((event) => {
            const saved = Array.from(entriesByDate.values()).some((entries) => entries.some((entry) => entry.kind === "event" && String(entry.sourceId) === String(event.id)));
            return <article className={styles.result} key={event.id}><h4>{event.name}</h4><p>{event.time || c.unknownTime} · {event.city || c.unknownCity}</p>{["cancelled", "postponed"].includes(event.event_status) && <p>{event.event_status === "cancelled" ? c.cancelled : c.postponed}</p>}<button type="button" disabled={disabled || saved || !onAddAtlasEvent || event.event_status === "cancelled"} onClick={() => act(`add-${event.id}`, () => onAddAtlasEvent(event), () => setFeedback(c.savedMessage))}>{busy === `add-${event.id}` ? c.saving : saved ? c.saved : c.add}</button></article>;
          })}</div></>}

          {panel === "notifications" && <div className={styles.form}><h4>{c.notifications}</h4><p className={styles.muted}>{c.notificationHint}</p><p>{pushState === "enabled" ? c.enabled : c.disabled}</p>{!pushAvailable ? <p className={styles.muted}>{c.unavailable}</p> : pushState === "denied" ? <p className={styles.muted}>{c.blocked}</p> : <button type="button" disabled={pushState === "loading" || disabled} onClick={() => act("push", onEnablePush)}>{pushState === "loading" ? c.loading : pushState === "enabled" ? c.disable : c.enable}</button>}{onToggleDigest && <label className={styles.checkbox}><input type="checkbox" checked={digestEnabled} disabled={digestBusy || disabled} onChange={() => act("digest", onToggleDigest)} />{c.digest}{digestTimezone ? ` · ${digestTimezone}` : ""}</label>}</div>}

          {panel === "day" && (activeEntry ? <div className={styles.detail}>
            <button type="button" className={styles.back} onClick={() => setSelection({ routeId: initialEventId, id: null, date: selectedDateKey })}><ChevronLeft size={14} />{c.back}</button>
            <p className={styles.eyebrow}>{activeEntry.kind === "event" ? c.events : c.privateEvent}</p><h4>{activeEntry.title}</h4>
            <p>{activeEntry.time || c.unknownTime}</p><p className={styles.muted}>{activeEntry.city || c.unknownCity}</p>{activeEntry.notes && <p className={styles.notes}>{activeEntry.notes}</p>}
            {activeEntry.kind === "event" ? <div className={styles.actions}>
              <button type="button" disabled={disabled} onClick={() => act("going", () => onToggleGoing(activeEntry.sourceId))}>{activeEntry.status === "going" ? c.going : c.markGoing}</button>
              <button type="button" onClick={() => onOpenEvent(activeEntry)}>{c.open}</button>
              <button type="button" onClick={() => onDirections(activeEntry)}>{c.directions}</button>
              <button type="button" onClick={() => onShowOnMap(activeEntry)}>{c.map}</button>
              {onShareEvent && <button type="button" onClick={() => onShareEvent(activeEntry)}><UserPlus size={15} />{c.invite}</button>}
              {onRemoveEvent && <button type="button" disabled={disabled} onClick={() => act("remove", () => onRemoveEvent(activeEntry.sourceId), () => setSelection({ routeId: initialEventId, id: null, date: selectedDateKey }))}>{c.remove}</button>}
            </div> : <button type="button" disabled={disabled} onClick={() => act("remove", () => onRemovePersonal(activeEntry.sourceId), () => setSelection({ routeId: initialEventId, id: null, date: selectedDateKey }))}>{c.remove}</button>}
            {activeEntry.kind === "event" && <label className={styles.reminder}>{c.reminder}<select value={activeEntry.reminderMode || "off"} disabled={reminderBusy || disabled} onChange={(event) => { const mode = event.target.value; act("reminder", () => onSetEventReminder(activeEntry.sourceId, mode)); }}><option value="off">{c.off}</option><option value={activeEntry.kind === "event" ? "day_before" : "hour_before"}>{activeEntry.kind === "event" ? c.dayBefore : c.hourBefore}</option>{activeEntry.kind === "event" && activeEntry.reminderMode === "on_the_day" && <option value="on_the_day">{c.today}</option>}</select></label>}
          </div> : <div className={styles.dayEntries}>{selectedEntries.length ? selectedEntries.map((entry) => <button key={entry.id} type="button" className={styles.entry} onClick={() => selectEntry(entry)}><span className={styles.entryTime}>{entry.time || c.unknownTime}</span><strong>{entry.title}</strong><span>{entry.city || c.unknownCity}</span></button>) : <p className={styles.empty}>{c.empty}</p>}</div>)}
          {feedback && <p role="status" className={styles.feedback}>{feedback}</p>}
        </div>
      </aside>
    </div>
  );
}
