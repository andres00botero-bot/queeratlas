"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BedDouble, Bell, Bookmark, CalendarDays, Check, Coffee, Disc3, FolderHeart, LockKeyhole, MapPin, Martini, MoreHorizontal, Plus, Search, Store, UtensilsCrossed, Waves, X } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getAtlasCopy } from "@/lib/i18n/atlasCollections";
import { useAtlasCollections } from "@/features/favorites/useAtlasCollections";
import { filterCollectionItems, itemDateKey, itemEndDateKey, localTodayKey, savedCityKey, savedItemCategory, savedItemKey } from "@/features/favorites/logic/atlasCollectionItems";
import { citySelectionPath } from "@/lib/cityRouting";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { formatCityLabel } from "@/features/favorites/favoritesPageUtils";
import styles from "./AtlasCollections.module.css";
import AtlasFollowedCities from "./AtlasFollowedCities";

const ICONS = { hotels: BedDouble, cafes: Coffee, bars: Martini, clubs: Disc3, restaurants: UtensilsCrossed, stores: Store, saunas: Waves, events: CalendarDays, other: MapPin };
const CATEGORIES = Object.keys(ICONS);

function itemHref(item, locale) {
  return toLocalePath(citySelectionPath(item.city, item.savedType === "event" ? { eventId: item.id } : { placeId: item.id }), locale);
}

function EventDate({ item, locale, fallback }) {
  const date = itemDateKey(item);
  return date ? <time dateTime={date}>{new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${date}T12:00:00`))}</time> : <span>{fallback}</span>;
}

export default function AtlasCollections(props) {
  const store = useAtlasCollections(props.userId, Boolean(props.userId));
  return <AtlasCollectionsView {...props} store={store} />;
}

export function AtlasCollectionsView({ store, cityPreviewEvents = null, savedPlaces = [], savedEvents = [], loading, onUnsave, onOpenCalendar, reminderModes = {}, onReminder, reminderBusy = false, pushState, onEnablePush, onDisablePush, pushAvailable = false }) {
  const { locale } = useLocale();
  const copy = getAtlasCopy(locale);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("all");
  const [collectionId, setCollectionId] = useState("");
  const [period, setPeriod] = useState("upcoming");
  const [limit, setLimit] = useState(18);
  const [editor, setEditor] = useState(null);
  const [draft, setDraft] = useState("");
  const [chosenLists, setChosenLists] = useState([]);
  const [message, setMessage] = useState("");
  const editorDialogRef = useRef(null);
  useEffect(() => {
    if (editor && editorDialogRef.current && !editorDialogRef.current.open) {
      editorDialogRef.current.showModal();
      editorDialogRef.current.querySelector("input,textarea")?.focus();
    }
  }, [editor]);
  const items = useMemo(() => [...savedPlaces.map((item) => ({ ...item, savedType: "place" })), ...savedEvents.map((item) => ({ ...item, savedType: "event" }))], [savedPlaces, savedEvents]);
  const today = localTodayKey();
  const selected = store.data.collections.find((list) => list.id === collectionId) || null;
  const filtered = useMemo(() => filterCollectionItems(items, { search, city, category, collection: selected, period, today }), [items, search, city, category, selected, period, today]);
  const cityGroups = useMemo(() => {
    const groups = new Map();
    items.forEach((item) => {
      const key = savedCityKey(item.city);
      if (!key) return;
      if (!groups.has(key)) groups.set(key, { key, label: formatCityLabel(item.city), count: 0 });
      groups.get(key).count += 1;
    });
    return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, locale));
  }, [items, locale]);
  const upcoming = items.filter((item) => item.savedType === "event" && itemEndDateKey(item) >= today).sort((a, b) => itemDateKey(a).localeCompare(itemDateKey(b))).slice(0, 2);
  const editingDisabled = store.loading || store.saving || store.unavailable || Boolean(store.error);
  const itemCount = (list) => items.filter((item) => list.itemIds.includes(savedItemKey(item))).length;

  const resetFilters = () => { setSearch(""); setCity(""); setCategory("all"); setCollectionId(""); setPeriod("upcoming"); setLimit(18); };
  const openEditor = (mode, item = null) => {
    setMessage("");
    setEditor({ mode, item });
    setDraft(mode === "note" ? store.data.notes[savedItemKey(item)] || "" : mode === "rename" ? selected?.name || "" : "");
    setChosenLists(item ? store.data.collections.filter((list) => list.itemIds.includes(savedItemKey(item))).map((list) => list.id) : []);
  };
  const commitEditor = async (event) => {
    event.preventDefault();
    if (editingDisabled) return;
    if (editor.mode === "rename" && !selected) { setEditor(null); setMessage(copy.syncError); return; }
    const next = { ...store.data, collections: store.data.collections.map((list) => ({ ...list, itemIds: [...list.itemIds] })), notes: { ...store.data.notes } };
    if (editor.mode === "create") {
      if (!draft.trim()) return;
      next.collections.push({ id: crypto.randomUUID(), name: draft.trim(), itemIds: [] });
    } else if (editor.mode === "rename") {
      if (!draft.trim()) return;
      next.collections = next.collections.map((list) => list.id === selected.id ? { ...list, name: draft.trim() } : list);
    } else if (editor.mode === "note") {
      const key = savedItemKey(editor.item);
      if (draft.trim()) next.notes[key] = draft.trim(); else delete next.notes[key];
    } else if (editor.mode === "organize") {
      const key = savedItemKey(editor.item);
      next.collections = next.collections.map((list) => ({ ...list, itemIds: chosenLists.includes(list.id) ? [...new Set([...list.itemIds, key])] : list.itemIds.filter((id) => id !== key) }));
    }
    const success = await store.updateDocument(next);
    if (success) { setEditor(null); setMessage(copy.saved); }
  };
  const deleteCollection = async () => {
    if (!selected || !window.confirm(copy.deleteConfirm)) return;
    if (await store.updateDocument({ ...store.data, collections: store.data.collections.filter((list) => list.id !== selected.id) })) setCollectionId("");
  };

  return <section className={styles.root} aria-labelledby="atlas-collections-title">
    <header className={styles.opening}>
      <div><p className={styles.eyebrow}>MY ATLAS / {copy.collections}</p><h2 id="atlas-collections-title">{copy.title}</h2><p>{copy.intro}</p><span className={styles.private}><LockKeyhole size={13} aria-hidden="true" />{copy.private}</span></div>
      <button className={styles.primary} onClick={() => openEditor("create")} disabled={editingDisabled || store.data.collections.length >= 24}><Plus size={17} aria-hidden="true" />{copy.newCollection}</button>
    </header>

    {(store.unavailable || store.error) && <div className={styles.notice} role="status">{store.unavailable ? copy.unavailable : copy.syncError}<button onClick={store.reload}>{copy.retry}</button></div>}
    <p className={styles.status} role="status" aria-live="polite">{store.saving ? copy.saving : message}</p>

    {editor && <dialog ref={editorDialogRef} className={styles.editorDialog} onCancel={() => setEditor(null)} aria-label={editor.mode === "create" ? copy.newCollection : editor.mode === "organize" ? copy.manageCollections : copy.note}><form className={styles.editor} onSubmit={commitEditor}>
      <div className={styles.row}><h3>{editor.mode === "create" ? copy.newCollection : editor.mode === "rename" ? copy.rename : editor.mode === "organize" ? copy.manageCollections : copy.note}{editor.item ? ` · ${editor.item.name}` : ""}</h3><button type="button" className={styles.iconButton} onClick={() => setEditor(null)} aria-label={copy.cancel}><X size={20} /></button></div>
      {(store.error || store.unavailable) && <div className={styles.notice} role="alert">{copy.syncError}<button type="button" onClick={store.reload}>{copy.retry}</button></div>}
      {editor.mode === "organize" ? <fieldset className={styles.checklist}><legend>{copy.chooseCollection}</legend>{store.data.collections.length ? store.data.collections.map((list) => <label key={list.id}><input type="checkbox" checked={chosenLists.includes(list.id)} onChange={(event) => setChosenLists((current) => event.target.checked ? [...current, list.id] : current.filter((id) => id !== list.id))} />{list.name}</label>) : <button type="button" onClick={() => openEditor("create")}>{copy.newCollection}</button>}</fieldset> : <label className={styles.field}>{editor.mode === "note" ? copy.note : copy.collectionName}{editor.mode === "note" ? <textarea autoFocus maxLength={500} rows={3} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={copy.notePlaceholder} /> : <input autoFocus required maxLength={60} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Copenhagen after dark" />}</label>}
      <div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setEditor(null)}>{copy.cancel}</button><button className={styles.primary} disabled={editingDisabled}>{store.saving ? copy.saving : editor.mode === "create" ? copy.create : copy.save}</button></div>
    </form></dialog>}

    <AtlasFollowedCities store={store} previewEvents={cityPreviewEvents} />
    {upcoming.length > 0 && <section className={styles.upcoming} aria-labelledby="atlas-coming-up"><div className={styles.row}><h3 id="atlas-coming-up"><CalendarDays size={18} aria-hidden="true" />{copy.comingUp}</h3><button className={styles.textButton} onClick={onOpenCalendar}>{copy.viewCalendar}<ArrowUpRight size={16} aria-hidden="true" /></button></div>
      {upcoming.map((item) => <div className={styles.eventRow} key={item.id}><Link href={itemHref(item, locale)}><span className={styles.date}><EventDate item={item} locale={locale} fallback={copy.eventDateUnknown} /></span><strong>{item.name}</strong><span>{formatCityLabel(item.city)}</span></Link><label className={styles.reminder}><Bell size={15} aria-hidden="true" /><span className={styles.srOnly}>{copy.reminder} · {item.name}</span><select value={reminderModes[String(item.id)] || "off"} onChange={(event) => onReminder(item.id, event.target.value)} disabled={reminderBusy}><option value="off">{copy.reminderOff}</option><option value="day_before">{copy.dayBefore}</option><option value="day_of">{copy.onTheDay}</option></select></label></div>)}
      <details className={styles.notificationOptions}><summary>{copy.reminderOptions} · 09:00 · {Intl.DateTimeFormat().resolvedOptions().timeZone}</summary><p className={styles.quiet}>{copy.reminderHint}</p><button className={styles.textButton} disabled={pushState === "loading" || !pushAvailable} onClick={pushState === "enabled" ? onDisablePush : onEnablePush}><Bell size={14} aria-hidden="true" />{pushState === "enabled" ? copy.disableNotifications : copy.enableNotifications}</button><p className={styles.quiet}>{pushAvailable ? copy.notificationHint : copy.notificationsUnavailable}</p></details>
    </section>}

    {store.data.collections.length > 0 && <div className={styles.shelves} aria-label={copy.lists}>
      {store.data.collections.map((list, index) => <button key={list.id} className={`${styles.cover} ${collectionId === list.id ? styles.coverSelected : ""}`} data-tone={(index + 1) % 3} onClick={() => { setCollectionId(collectionId === list.id ? "" : list.id); setCity(""); setLimit(18); }} aria-pressed={collectionId === list.id}><FolderHeart size={21} aria-hidden="true" /><strong>{list.name}</strong><span>{itemCount(list)} · {copy.lists}<ArrowUpRight size={16} aria-hidden="true" /></span></button>)}
    </div>}

    {items.length > 0 && <>
      <div className={styles.listHeading}><h3>{selected?.name || (city ? cityGroups.find((group) => group.key === city)?.label : copy.allSaved)} <span>{filtered.length}</span></h3>{selected && <div className={styles.actions}><button className={styles.textButton} disabled={editingDisabled} onClick={() => openEditor("rename")}>{copy.rename}</button><button className={styles.textButton} disabled={editingDisabled} onClick={deleteCollection}>{copy.deleteCollection}</button></div>}</div>
      <div className={styles.filters}><label className={styles.search}><Search size={18} aria-hidden="true" /><span className={styles.srOnly}>{copy.search}</span><input type="search" value={search} placeholder={copy.search} onChange={(event) => { setSearch(event.target.value); setLimit(18); }} /></label><label><span className={styles.srOnly}>{copy.allCities}</span><select value={city} onChange={(event) => { setCity(event.target.value); setLimit(18); }}><option value="">{copy.allCities}</option>{cityGroups.map((group) => <option key={group.key} value={group.key}>{group.label}</option>)}</select></label><label><span className={styles.srOnly}>{copy.allTypes}</span><select value={category} onChange={(event) => { setCategory(event.target.value); setLimit(18); }}><option value="all">{copy.allTypes}</option>{CATEGORIES.map((key) => <option key={key} value={key}>{copy[key]}</option>)}</select></label></div>
      <div className={styles.period}><button aria-pressed={period === "upcoming"} onClick={() => { setPeriod("upcoming"); setLimit(18); }}>{copy.allSaved}</button><button aria-pressed={period === "past"} onClick={() => { setPeriod("past"); setLimit(18); }}>{copy.past}</button>{(search || city || category !== "all" || collectionId) && <button onClick={resetFilters}>{copy.clearFilters}</button>}</div>
    </>}

    {loading ? <div className={styles.empty} role="status"><Bookmark size={26} aria-hidden="true" /><p>{copy.loading}</p></div> : !items.length ? <div className={styles.empty}><Bookmark size={30} aria-hidden="true" /><h3>{copy.emptyTitle}</h3><p>{copy.emptyText}</p><Link className={styles.primary} href={toLocalePath("/cities", locale)}>{copy.explore}<ArrowUpRight size={16} aria-hidden="true" /></Link></div> : !filtered.length ? <div className={styles.empty}><p>{copy.emptyFilter}</p><button className={styles.secondary} onClick={resetFilters}>{copy.clearFilters}</button></div> : <div className={styles.items}>{filtered.slice(0, limit).map((item) => {
      const key = savedItemKey(item); const kind = savedItemCategory(item); const Icon = ICONS[kind];
      return <article className={styles.item} key={key}><Link className={styles.itemMain} href={itemHref(item, locale)}><span className={styles.itemIcon} data-kind={kind}><Icon size={22} aria-hidden="true" /></span><div><span className={styles.meta}>{formatCityLabel(item.city)} · {copy[kind]}</span><h4>{item.name}</h4>{item.savedType === "event" && <span className={styles.date}><EventDate item={item} locale={locale} fallback={copy.eventDateUnknown} /></span>}<span className={styles.view}>{item.savedType === "event" ? copy.viewEvent : copy.viewPlace}<ArrowUpRight size={14} aria-hidden="true" /></span></div></Link>
        {store.data.notes[key] && <p className={styles.note}>{store.data.notes[key]}</p>}
        <div className={styles.itemFooter}><button className={styles.textButton} disabled={editingDisabled} onClick={() => openEditor("note", item)}>{store.data.notes[key] ? copy.edit : copy.addNote}</button><span>{store.data.collections.filter((list) => list.itemIds.includes(key)).slice(0, 2).map((list) => <span className={styles.listTag} key={list.id}><Check size={11} aria-hidden="true" />{list.name}</span>)}</span><details className={styles.menu}><summary aria-label={`${copy.more} · ${item.name}`}><MoreHorizontal size={20} aria-hidden="true" /></summary><div><button disabled={editingDisabled} onClick={(event) => { event.currentTarget.closest("details").removeAttribute("open"); openEditor("organize", item); }}>{copy.organize}</button>{selected && <button disabled={editingDisabled} onClick={() => store.updateDocument({ ...store.data, collections: store.data.collections.map((list) => list.id === selected.id ? { ...list, itemIds: list.itemIds.filter((id) => id !== key) } : list) })}>{copy.removeFromCollection}</button>}<button onClick={() => { if (window.confirm(copy.unsaveConfirm)) onUnsave(key); }}>{copy.unsave}</button></div></details></div>
      </article>;
    })}</div>}
    {filtered.length > limit && <div className={styles.more}><button className={styles.secondary} onClick={() => setLimit((current) => current + 18)}>{copy.showMore}</button></div>}
  </section>;
}
