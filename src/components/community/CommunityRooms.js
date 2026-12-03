"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Bell, BellOff, CalendarDays, Check, Flag, MapPin, MessageCircle, MessagesSquare, Pin, Plus, Search, Send, ShieldCheck, Users, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { supabase } from "@/lib/supabase";
import { cityCoreConfig } from "@/lib/cityCore";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { roomCopy } from "@/lib/roomCopy";
import AmbassadorBadge from "@/components/ambassador/AmbassadorBadge";
import { PRIVACY_CHANGED } from "@/lib/memberPrivacy";

const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-cyan-200 px-5 py-2.5 text-sm font-semibold text-[#111724] transition-colors hover:bg-cyan-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-4 py-2 text-sm text-slate-200 hover:border-fuchsia-200/40 hover:bg-fuchsia-200/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200";
const input = "min-h-12 w-full rounded-2xl border border-white/15 bg-[#151522] px-4 py-3 text-base text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-cyan-200 disabled:opacity-50";
const card = "rounded-3xl border border-white/10 bg-[#211b30]/80";
const label = value => String(value || "").replace(/[_-]/g, " ").replace(/\b\w/g, char => char.toUpperCase());
const merge = (previous, next) => [...new Map([...previous, ...next].map(row => [row.id, row])).values()];
const allowContent = () => false;

function previewRequest(data, action, payload) {
  if (data.failActions?.includes(action)) throw new Error("preview_failure");
  const room = data.rooms.find(item => item.id === payload.room_id);
  if (action === "permissions") return data.permissions || { is_admin: true, can_host_city: true, host_cities: [] };
  if (action === "events") return { events: data.events || [] };
  if (action === "list") return { rooms: data.rooms.filter(item => (!payload.city || item.city === payload.city) && (!payload.search || `${item.name} ${item.description}`.toLowerCase().includes(payload.search.toLowerCase())) && (payload.filter === "all" || (payload.filter === "mine" ? item.following : item.kind === payload.filter))), cities: [...new Set(data.rooms.map(item => item.city).filter(Boolean))], has_more: false };
  if (action === "room") return { room, threads: data.threads.filter(item => item.room_id === room?.id), has_more: false, can_manage: true };
  if (action === "messages") { const messages = data.messages.filter(item => item.thread_id === payload.thread_id && (!payload.before_at || item.created_at < payload.before_at || (item.created_at === payload.before_at && item.id < payload.before_id))); return { messages: messages.slice(-50), has_more: messages.length > 50 }; }
  if (action === "follow") { Object.assign(room, { following: payload.following, muted: payload.muted }); return { following: room.following, muted: room.muted }; }
  if (action === "close") { room.closed = payload.closed; return {}; }
  if (action === "pin") { data.threads.filter(item => item.room_id === payload.room_id).forEach(item => { item.pinned = item.id === payload.thread_id && payload.pinned; }); return {}; }
  if (action === "read") return {};
  const id = crypto.randomUUID();
  if (action === "create_room") { data.rooms.push({ ...payload, id, following: false, closed: false, thread_count: 0, message_count: 0, participant_count: 0 }); return { room_id: id }; }
  if (action === "create_thread") { data.threads.push({ id, room_id: payload.room_id, title: payload.title, author_id: "preview-user", alias: "You", message_count: 1, created_at: new Date().toISOString() }); data.messages.push({ id: crypto.randomUUID(), thread_id: id, user_id: "preview-user", alias: "You", text: payload.text, created_at: new Date().toISOString(), ambassador_roles: [] }); return { thread_id: id }; }
  if (action === "send") { data.messages.push({ ...payload, id, user_id: "preview-user", alias: "You", created_at: new Date().toISOString(), ambassador_roles: [] }); return { message_id: id }; }
  throw new Error("unsupported_preview_action");
}

/** initialRoomId opens a home-card selection; onReport receives existing moderation payloads.
 * preview is development-only synthetic { rooms, threads, messages, events?, permissions?, failActions? }.
 * The keyed owner prevents one account's requests/drafts surviving a session change. */
export default function CommunityRooms(props) {
  const { user } = useAuth();
  return <RoomsWorkspace key={props.preview ? "preview" : user?.id || "guest"} {...props} />;
}

function RoomsWorkspace({ initialRoomId = "", onReport, isContentBlocked = allowContent, preview = null }) {
  const { user, isLoading } = useAuth();
  const { locale } = useLocale();
  const c = roomCopy(locale);
  const userId = preview ? "preview-user" : user?.id || "";
  const local = path => toLocalePath(path, locale);
  const fixture = useRef(preview ? structuredClone(preview) : null);
  const active = useRef(true);
  const controllers = useRef(new Set());
  const sequence = useRef({ list: 0, room: 0, messages: 0, events: 0 });
  const [rooms, setRooms] = useState([]);
  const [availableCities, setAvailableCities] = useState([]);
  const [moreRooms, setMoreRooms] = useState(false);
  const [filters, setFilters] = useState({ city: "", search: "", filter: "all" });
  const [searchText, setSearchText] = useState("");
  const [roomId, setRoomId] = useState(String(initialRoomId || ""));
  const [threadId, setThreadId] = useState("");
  const [roomResult, setRoomResult] = useState(null);
  const [messages, setMessages] = useState([]);
  const [olderMessages, setOlderMessages] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [roomLoading, setRoomLoading] = useState(false);
  const [messageLoading, setMessageLoading] = useState(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [showNewThread, setShowNewThread] = useState(false);
  const [roomDraft, setRoomDraft] = useState({ kind: "city", city: "", name: "", description: "", event_id: "" });
  const [eventSearch, setEventSearch] = useState("");
  const [events, setEvents] = useState([]);
  const [eventsSearched, setEventsSearched] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [threadDrafts, setThreadDrafts] = useState({});
  const [reply, setReply] = useState(null);
  const messageBox = useRef(null);
  const lastMessage = useRef(null);
  const composer = useRef(null);
  const conversationPane = useRef(null);
  const threadTitleField = useRef(null);
  const newRoomForm = useRef(null);
  const loadedThread = useRef("");
  const jumpToLatest = useRef(false);
  const requests = useRef(new Map());
  const routeNow = useRef({ roomId, threadId });
  const loadersNow = useRef(null);
  const selectedBlocked = Boolean(roomId && isContentBlocked("community-topic", roomId));
  const room = !selectedBlocked && roomResult?.room?.id === roomId ? roomResult.room : null;
  const roomReady = Boolean(room);
  const visibleRooms = rooms.filter(item => !isContentBlocked("community-topic", item.id));
  const visibleMessages = messages.filter(item => !isContentBlocked("community-message", item.id));
  const threads = room ? roomResult.threads || [] : [];
  const thread = threads.find(item => item.id === threadId);
  const threadDraft = threadDrafts[roomId] || { title: "", text: "" };
  const draft = drafts[threadId] || "";
  const cities = Object.keys(cityCoreConfig).sort((a, b) => label(a).localeCompare(label(b), locale));
  const timestamp = value => value ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : c.noActivity;

  const call = useCallback(async (action, payload = {}) => {
    if (fixture.current) return structuredClone(previewRequest(fixture.current, action, payload));
    const controller = new AbortController();
    controllers.current.add(controller);
    const timer = setTimeout(() => controller.abort(), 12000);
    try { const { data, error: failure } = await supabase.rpc("qa_rooms", { action, payload }).abortSignal(controller.signal); if (failure) throw failure; if (!active.current) throw new Error("account_changed"); return data; }
    finally { clearTimeout(timer); controllers.current.delete(controller); }
  }, []);

  useEffect(() => { active.current = true; const pending = controllers.current; return () => { active.current = false; pending.forEach(controller => controller.abort()); }; }, []);
  const loadList = useCallback(async (offset = 0) => {
    const token = ++sequence.current.list;
    setLoading(true);
    try { const result = await call("list", { ...filters, offset }); if (active.current && token === sequence.current.list) { setRooms(previous => offset ? merge(previous, result.rooms || []) : result.rooms || []); setAvailableCities(result.cities || []); setMoreRooms(Boolean(result.has_more)); } }
    catch { if (active.current && token === sequence.current.list) setError(true); }
    finally { if (active.current && token === sequence.current.list) setLoading(false); }
  }, [call, filters]);
  const loadRoom = useCallback(async (offset = 0) => {
    if (!roomId) return;
    const token = ++sequence.current.room;
    setRoomLoading(true);
    try { const result = await call("room", { room_id: roomId, offset }); if (active.current && token === sequence.current.room) setRoomResult(previous => previous?.room?.id === roomId && (offset || previous.threads?.length > result.threads?.length) ? { ...result, threads: merge(previous.threads || [], result.threads || []).sort((a,b) => Number(Boolean(b.pinned))-Number(Boolean(a.pinned)) || String(b.last_activity || b.created_at).localeCompare(String(a.last_activity || a.created_at))) } : result); }
    catch { if (active.current && token === sequence.current.room) setError(true); }
    finally { if (active.current && token === sequence.current.room) setRoomLoading(false); }
  }, [call, roomId]);
  const loadMessages = useCallback(async (older = null) => {
    if (!roomId || !threadId) return;
    const token = ++sequence.current.messages;
    const previousHeight = messageBox.current?.scrollHeight || 0;
    setMessageLoading(true);
    try {
      const result = await call("messages", { room_id: roomId, thread_id: threadId, ...(older ? { before_at: older.created_at, before_id: older.id } : {}) });
      if (!active.current || token !== sequence.current.messages) return;
      setMessages(previous => merge(older ? result.messages || [] : previous, older ? previous : result.messages || []).sort((a,b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)));
      if (older || loadedThread.current !== threadId) setOlderMessages(Boolean(result.has_more));
      loadedThread.current = threadId;
      if (older) requestAnimationFrame(() => { if (messageBox.current) messageBox.current.scrollTop += messageBox.current.scrollHeight - previousHeight; });
    } catch { if (active.current && token === sequence.current.messages) setError(true); }
    finally { if (active.current && token === sequence.current.messages) setMessageLoading(false); }
  }, [call, roomId, threadId]);
  useEffect(() => { loadersNow.current = { list: loadList, room: roomId ? loadRoom : null }; }, [loadList, loadRoom, roomId]);

  useEffect(() => { if (!userId) return; const gate = sequence.current; queueMicrotask(() => { setRooms([]); void loadList(); }); return () => { gate.list++; }; }, [loadList, userId]);
  useEffect(() => { if (!userId || !roomId) return; const gate = sequence.current; queueMicrotask(() => void loadRoom()); return () => { gate.room++; }; }, [loadRoom, userId, roomId]);
  useEffect(() => { if (!userId || !threadId) return; const gate = sequence.current; jumpToLatest.current = true; queueMicrotask(() => void loadMessages()); return () => { gate.messages++; }; }, [loadMessages, userId, threadId]);
  useEffect(() => {
    if (!userId || preview) return;
    const refresh = () => { if (document.visibilityState !== "visible") return; void loadList(); if (roomId) void loadRoom(); if (threadId) void loadMessages(); };
    const timer = setInterval(refresh, 30000); window.addEventListener("focus", refresh); window.addEventListener("online", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); window.removeEventListener("online", refresh); };
  }, [userId, preview, loadList, loadRoom, loadMessages, roomId, threadId]);
  useEffect(() => {
    if (!userId || preview) return;
    const clearSensitive = () => {
      sequence.current.list++; sequence.current.room++; sequence.current.messages++;
      setRooms([]); setRoomResult(null); setMessages([]); loadedThread.current = "";
      void loadList(); if (roomId) void loadRoom(); if (threadId) void loadMessages();
    };
    window.addEventListener(PRIVACY_CHANGED, clearSensitive);
    return () => window.removeEventListener(PRIVACY_CHANGED, clearSensitive);
  }, [userId, preview, loadList, loadRoom, loadMessages, roomId, threadId]);

  useEffect(() => { if (jumpToLatest.current && messages.length) { jumpToLatest.current = false; messageBox.current?.scrollTo({ top: messageBox.current.scrollHeight, behavior: "instant" }); } }, [messages]);
  useEffect(() => {
    if (!threadId || !roomReady) return;
    const pane = conversationPane.current;
    const size = () => { pane?.style.setProperty("--qa-rooms-viewport", `${window.visualViewport?.height || window.innerHeight}px`); };
    size();
    const frame = requestAnimationFrame(() => pane?.scrollIntoView({ block: "start", behavior: "instant" }));
    window.visualViewport?.addEventListener("resize", size);
    return () => { cancelAnimationFrame(frame); window.visualViewport?.removeEventListener("resize", size); };
  }, [roomId, threadId, roomReady]);
  useEffect(() => {
    if (showNewThread && roomReady && !threadId) {
      const frame = requestAnimationFrame(() => { threadTitleField.current?.focus(); threadTitleField.current?.scrollIntoView({ block: "center", behavior: "smooth" }); });
      return () => cancelAnimationFrame(frame);
    }
  }, [showNewThread, roomReady, threadId]);
  useEffect(() => {
    if (!showNewRoom || roomId) return;
    const frame = requestAnimationFrame(() => { newRoomForm.current?.scrollIntoView({ block: "start", behavior: "smooth" }); newRoomForm.current?.querySelector("select")?.focus({ preventScroll: true }); });
    return () => cancelAnimationFrame(frame);
  }, [showNewRoom, roomId]);
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last || !lastMessage.current || !threadId || !room?.following || isContentBlocked("community-message", last.id)) return;
    let marked = false;
    const mark = () => { if (marked || document.visibilityState !== "visible") return; const rect = lastMessage.current?.getBoundingClientRect(); const boundary = Math.min(window.innerHeight, composer.current?.getBoundingClientRect().top || window.innerHeight); if (!rect || rect.top < 0 || rect.bottom > boundary || rect.bottom <= 0) return; marked = true; void call("read", { thread_id: threadId, through_at: last.created_at, through_id: last.id }).then(() => { if (active.current) void loadList(); }).catch(() => {}); };
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) mark(); }, { root: messageBox.current, threshold: 0.6 });
    observer.observe(lastMessage.current); document.addEventListener("visibilitychange", mark);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", mark); };
  }, [messages, threadId, room?.following, call, loadList, isContentBlocked]);

  useEffect(() => {
    const fromUrl = () => { const params = new URLSearchParams(window.location.search); const roomId = params.get("room") || initialRoomId || ""; const threadId = params.get("thread") || ""; routeNow.current = { roomId, threadId }; setRoomId(roomId); setThreadId(threadId); setMessages([]); loadedThread.current = ""; setRoomResult(null); };
    queueMicrotask(fromUrl); window.addEventListener("popstate", fromUrl); return () => window.removeEventListener("popstate", fromUrl);
  }, [initialRoomId]);
  function navigate(nextRoom = "", nextThread = "") {
    sequence.current.room++; sequence.current.messages++;
    routeNow.current = { roomId: nextRoom, threadId: nextThread };
    setRoomId(nextRoom); setThreadId(nextThread); setMessages([]); loadedThread.current = ""; setReply(null); setShowNewThread(false); setError(false); setNotice("");
    if (nextRoom !== roomId) setRoomResult(null);
    if (!preview) { const url = new URL(window.location.href); url.searchParams.set("view", "chat"); if (nextRoom) url.searchParams.set("room", nextRoom); else url.searchParams.delete("room"); if (nextThread) url.searchParams.set("thread", nextThread); else url.searchParams.delete("thread"); window.history.pushState({}, "", url); }
  }
  function requestId(key, text) { const existing = requests.current.get(key); if (existing?.text === text) return existing.id; const id = crypto.randomUUID(); requests.current.set(key, { text, id }); return id; }
  async function mutate(action, payload, success) { if (busy) return; setBusy(true); setError(false); setNotice(""); try { const result = await call(action, payload); if (!active.current) return; await success?.(result); if (active.current) { await loadersNow.current?.list(); await loadersNow.current?.room?.(); } } catch { if (active.current) setError(true); } finally { if (active.current) setBusy(false); } }
  async function findEvents() { const token = ++sequence.current.events; try { const result = await call("events", { city: roomDraft.city, search: eventSearch }); if (active.current && token === sequence.current.events) { setEvents(result.events || []); setEventsSearched(true); } } catch { if (active.current) setError(true); } }
  function updateThreadDraft(key, value) { setThreadDrafts(current => ({ ...current, [roomId]: { ...(current[roomId] || { title: "", text: "" }), [key]: value } })); }
  function createEventRoom() { setShowNewRoom(true); setRoomDraft(current => ({ ...current, kind: "event", city: current.city || filters.city })); }
  const profileLink = id => local(`/favorites?member=${encodeURIComponent(id)}`);

  if (!preview && isLoading) return <p role="status" className={`${card} p-6 text-slate-300`}>{c.loading}</p>;
  if (!userId) return <Link href={local("/?join=true")} className={primary}>{c.signIn}</Link>;

  return <section data-rooms-workspace className={`min-w-0 text-white ${threadId ? "pb-[calc(9rem+env(safe-area-inset-bottom))]" : "space-y-5"}`} aria-label={c.title}>
    {!roomId && <header className="rounded-[30px] border border-fuchsia-200/15 bg-[radial-gradient(ellipse_at_100%_0%,rgba(139,72,177,.28),transparent_65%),linear-gradient(125deg,#2c203a,#192531)] p-5 shadow-[0_20px_70px_rgba(0,0,0,.2)] sm:p-7">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div className="max-w-2xl"><p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-cyan-200"><MessagesSquare size={17} aria-hidden="true" />{c.title}</p><h2 className="qa-display mt-3 max-w-xl text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{c.purposeTitle}</h2><p className="mt-3 max-w-xl text-sm leading-6 text-slate-200">{c.purposeIntro}</p></div><button type="button" className={`${primary} shrink-0 self-start shadow-[0_8px_28px_rgba(165,243,252,.12)] sm:self-center`} onClick={() => setShowNewRoom(value => !value)}><Plus size={17} aria-hidden="true" />{showNewRoom ? c.closeForm : c.newRoom}</button></div>
      <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-slate-300"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-fuchsia-200" aria-hidden="true" />{c.purposeVisibility}</p>
    </header>}
    {showNewRoom && !threadId && <form ref={newRoomForm} className={`${card} space-y-4 p-5 sm:p-6`} onSubmit={event => { event.preventDefault(); void mutate("create_room", { ...roomDraft, event_id: roomDraft.kind === "event" ? roomDraft.event_id : null }, result => { setShowNewRoom(false); setRoomDraft({ kind: "city", city: "", name: "", description: "", event_id: "" }); if (routeNow.current.roomId === roomId) navigate(result.room_id); setNotice(result.existing ? c.existingRoom : c.saved); }); }}>
      <div><h3 className="qa-display text-xl font-semibold">{c.newRoom}</h3><p className="mt-2 text-sm leading-6 text-slate-300">{c.createRoomHelp}</p></div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm"><span>{c.type}</span><select className={input} value={roomDraft.kind} onChange={event => setRoomDraft(current => ({ ...current, kind: event.target.value, city: "" }))}><option value="city">{c.cityRoom}</option><option value="event">{c.eventRoom}</option></select></label><label className="space-y-2 text-sm"><span>{c.roomCity}</span><select required className={input} value={roomDraft.city} onChange={event => { setRoomDraft(current => ({ ...current, city: event.target.value, event_id: "" })); setEvents([]); setEventsSearched(false); }}><option value="">{c.city}</option>{cities.map(value => <option key={value} value={value}>{label(value)}</option>)}</select></label></div>
      {roomDraft.kind === "event" ? <div className="space-y-3"><p className="text-xs leading-5 text-slate-400">{c.eventHelp}</p><div className="flex gap-2"><input className={input} aria-label={c.eventSearch} value={eventSearch} onChange={event => setEventSearch(event.target.value)} /><button type="button" className={secondary} onClick={() => void findEvents()}>{c.find}</button></div><label className="block space-y-2 text-sm"><span>{c.selectEvent}</span><select required className={input} value={roomDraft.event_id} onChange={event => { const item = events.find(row => String(row.id) === event.target.value); setRoomDraft(current => ({ ...current, event_id: event.target.value, name: item?.name || current.name })); }}><option value="">{c.selectEvent}</option>{events.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{eventsSearched && !events.length && <p role="status" className="text-xs text-slate-400">{c.noEvents}</p>}</div> : null}
      <label className="block space-y-2 text-sm"><span>{c.roomName}</span><input required maxLength={100} className={input} value={roomDraft.name} onChange={event => setRoomDraft(current => ({ ...current, name: event.target.value }))} /></label><label className="block space-y-2 text-sm"><span>{c.description}</span><textarea required maxLength={500} rows={3} className={input} value={roomDraft.description} onChange={event => setRoomDraft(current => ({ ...current, description: event.target.value }))} /></label><button className={primary} disabled={busy}>{busy ? c.loading : c.create}</button>
    </form>}
    {notice === c.existingRoom && !threadId && <p role="status" className="rounded-2xl border border-cyan-200/20 bg-cyan-200/5 p-4 text-sm text-cyan-100">{notice}</p>}
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200/20 bg-rose-200/5 p-4 text-sm text-rose-100"><p>{c.error}</p><button className={secondary} onClick={() => { setError(false); void loadList(); if (roomId) void loadRoom(); if (threadId) void loadMessages(); }}>{c.retry}</button></div>}
    <div className={`grid min-w-0 gap-5 ${roomId ? "lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.8fr)]" : ""}`}>
      <aside className={`min-w-0 scroll-mt-5 ${roomId ? "hidden rounded-3xl border border-white/10 bg-[#171724]/90 p-4 lg:block" : ""}`}>
        <div className={roomId ? "mb-4" : "mb-5 flex flex-wrap items-end justify-between gap-4"}><div><h3 className="qa-display text-xl font-semibold">{roomId ? c.all : c.browseTitle}</h3>{!roomId && <p className="mt-2 text-sm leading-6 text-slate-300">{c.browseHelp}</p>}</div></div>
        <div className={roomId ? "" : "mb-5 rounded-3xl border border-white/10 bg-[#1a1b2b]/80 p-4 sm:p-5"}>
          <form className={`mb-4 grid gap-3 ${roomId ? "" : "sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)_auto]"}`} onSubmit={event => { event.preventDefault(); setFilters(current => ({ ...current, search: searchText.trim() })); }}><label className="min-w-0 space-y-2 text-sm text-slate-300"><span>{c.city}</span><select className={input} value={filters.city} onChange={event => setFilters(current => ({ ...current, city: event.target.value }))}><option value="">{c.anyCity}</option>{availableCities.slice().sort((a,b) => label(a).localeCompare(label(b),locale)).map(value => <option key={value} value={value}>{label(value)}</option>)}</select></label><label className="min-w-0 space-y-2 text-sm text-slate-300"><span>{c.search}</span><input className={input} value={searchText} placeholder={c.searchPlaceholder} maxLength={80} onChange={event => setSearchText(event.target.value)} /></label><button className={`${primary} self-end`}><Search size={16} aria-hidden="true" />{c.find}</button></form>
          <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={c.title}>{[["all",c.all],["city",c.citiesFilter],["event",c.events],["mine",c.mine]].map(([value,text]) => <button key={value} type="button" aria-pressed={filters.filter === value} onClick={() => setFilters(current => ({ ...current, filter: value }))} className={filters.filter === value ? primary : secondary}>{text}</button>)}</div>
        </div>
        <div className={`grid gap-4 ${!roomId ? visibleRooms.length > 2 ? "md:grid-cols-2 xl:grid-cols-3" : "md:grid-cols-2" : ""}`} aria-busy={loading}>
          {visibleRooms.map(item => <button type="button" key={item.id} onClick={() => navigate(item.id)} className={`group relative flex min-w-0 flex-col overflow-hidden rounded-[26px] border p-5 text-left shadow-[0_12px_36px_rgba(0,0,0,.14)] transition hover:-translate-y-0.5 hover:border-cyan-200/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 ${roomId === item.id ? "border-cyan-200/45 bg-[linear-gradient(145deg,#283647,#241f35)]" : "border-white/10 bg-[linear-gradient(145deg,#282238,#1b2030)]"}`}>
            <div className="flex items-start justify-between gap-3"><span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${item.kind === "event" ? "border-fuchsia-200/20 bg-fuchsia-200/10 text-fuchsia-200" : "border-cyan-200/20 bg-cyan-200/10 text-cyan-200"}`}>{item.kind === "event" ? <CalendarDays size={21} aria-hidden="true" /> : <MapPin size={21} aria-hidden="true" />}</span><div className="flex flex-wrap justify-end gap-2">{item.following && <span className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-slate-300"><Check size={11} aria-hidden="true" />{c.following}</span>}{item.unread_count > 0 && <span className="rounded-full bg-cyan-200 px-2.5 py-1 text-[11px] font-semibold text-[#151522]">{item.unread_count} {c.unread}</span>}</div></div>
            <p className={`mt-4 text-xs font-medium ${item.kind === "event" ? "text-fuchsia-200" : "text-cyan-200"}`}>{item.kind === "event" ? c.eventRoom : c.cityRoom} · {item.city ? label(item.city) : c.across}</p><h4 className="qa-display mt-2 text-2xl font-semibold leading-tight tracking-tight">{item.name}</h4><p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-200">{item.description}</p>
            <div className="mt-auto pt-5"><div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-300">{item.thread_count > 0 && <span className="inline-flex items-center gap-1.5"><MessagesSquare size={13} aria-hidden="true" />{item.thread_count} {item.thread_count === 1 ? c.conversationSingular : c.conversations}</span>}{item.participant_count > 0 && <span className="inline-flex items-center gap-1.5"><Users size={13} aria-hidden="true" />{item.participant_count} {item.participant_count === 1 ? c.memberSingular : c.members}</span>}</div><p className="mt-3 text-xs leading-5 text-slate-400">{item.closed ? c.closed : item.message_count > 0 && item.latest_at ? `${c.latestMessage} · ${timestamp(item.latest_at)}` : c.firstConversation}</p><div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4"><span className="text-sm font-semibold text-cyan-100">{c.openRoom}</span><span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-200/10 text-cyan-200 transition group-hover:bg-cyan-200 group-hover:text-[#141522]"><ArrowRight size={16} aria-hidden="true" /></span></div></div>
          </button>)}
        </div>
        {!loading && !visibleRooms.length && <div className={`${card} p-6`}><p className="font-semibold">{c.empty}</p><p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">{filters.filter === "mine" ? c.mineEmptyHelp : filters.filter === "event" ? c.eventEmptyHelp : c.emptyHint}</p><div className="mt-4 flex flex-wrap gap-3">{filters.filter === "event" && <button type="button" className={primary} onClick={createEventRoom}><Plus size={15} aria-hidden="true" />{c.newRoom}</button>}<button className={secondary} onClick={() => { setSearchText(""); setFilters({ city: "", search: "", filter: "all" }); }}>{c.showAll}</button></div></div>}{loading && <p className="py-4 text-sm text-slate-400" role="status">{c.loading}</p>}{moreRooms && <button className={`${secondary} mt-4`} disabled={loading} onClick={() => void loadList(rooms.length)}>{c.loadMore}</button>}
      </aside>
      {roomId && <div className="min-w-0">{!threadId && <button type="button" className={`${secondary} mb-4`} onClick={() => navigate()}><ArrowLeft size={15} aria-hidden="true" />{c.backRooms}</button>}{!room ? <p role="status" className={`${card} p-6 text-slate-300`}>{roomLoading && !selectedBlocked ? c.loading : c.error}</p> : <div ref={conversationPane} style={threadId ? { height: "calc(var(--qa-rooms-viewport, 100dvh) - 9.5rem - env(safe-area-inset-bottom))" } : undefined} className={`${card} scroll-mt-4 overflow-hidden ${threadId ? "flex min-h-0 flex-col" : ""}`}>
        {!threadId && <header className="border-b border-white/10 bg-[radial-gradient(ellipse_at_100%_0%,rgba(139,72,177,.22),transparent_65%),linear-gradient(135deg,#2c2840,#202535)] p-5 sm:p-6">
          <div className="flex items-start gap-3"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-200/20 bg-cyan-200/10 text-cyan-200">{room.kind === "event" ? <CalendarDays size={23} aria-hidden="true" /> : <MapPin size={23} aria-hidden="true" />}</span><div className="min-w-0"><p className="text-xs text-cyan-200">{room.kind === "event" ? c.eventRoom : c.cityRoom} · {room.city ? label(room.city) : c.across}</p><h2 className="qa-display mt-2 text-2xl font-semibold leading-tight">{room.name}</h2></div></div>
          <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-200">{room.description}</p><p className="mt-4 rounded-2xl border border-cyan-200/15 bg-cyan-200/[0.045] p-3 text-sm leading-6 text-cyan-50">{c.roomHow}</p>
          <div className="mt-4 flex flex-wrap gap-2"><button className={room.following ? secondary : primary} disabled={busy} onClick={() => void mutate("follow", { room_id: roomId, following: !room.following, muted: room.muted || false }, () => setNotice(room.following ? c.updated : c.followed))}>{room.following ? <Check size={15} aria-hidden="true" /> : <Bell size={15} aria-hidden="true" />}{room.following ? c.unfollow : c.follow}</button>{room.following && <button className={secondary} disabled={busy} onClick={() => void mutate("follow", { room_id: roomId, following: true, muted: !room.muted }, () => setNotice(room.muted ? c.updated : c.muted))}>{room.muted ? <Bell size={15} aria-hidden="true" /> : <BellOff size={15} aria-hidden="true" />}{room.muted ? c.unmute : c.mute}</button>}{onReport && <button type="button" className={secondary} onClick={() => onReport({ targetType: "community-topic", targetId: roomId, title: room.name })}><Flag size={14} aria-hidden="true" />{c.report}</button>}{room.closed && <span className="content-center rounded-full border border-white/15 px-3 text-xs text-slate-300">{c.closed}</span>}</div>
          <div className="mt-3 flex flex-wrap gap-x-5">{room.city && <Link className="inline-flex min-h-11 items-center gap-2 text-sm text-cyan-100 underline" href={local(`/${room.city}`)}><MapPin size={15} aria-hidden="true" />{c.cityGuide}</Link>}{room.event_id && room.city && <Link className="inline-flex min-h-11 items-center gap-2 text-sm text-fuchsia-100 underline" href={local(`/${room.city}?eventId=${room.event_id}`)}><CalendarDays size={15} aria-hidden="true" />{c.endOfEvent}</Link>}</div><p className="mt-3 text-xs leading-5 text-slate-400">{c.visibility} <Link className="text-cyan-200 underline" href={local("/community-policy")}>{c.rules}</Link></p>
          {roomResult.can_manage && (!room.closed || room.can_reopen !== false) && <details className="mt-3 text-xs text-slate-400"><summary className="min-h-11 cursor-pointer content-center">{c.host}</summary><button className={secondary} disabled={busy} onClick={() => void mutate("close", { room_id: roomId, closed: !room.closed }, () => setNotice(c.updated))}>{room.closed ? c.reopenRoom : c.closeRoom}</button></details>}
        </header>}
        {!threadId ? <div className="space-y-4 p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-semibold">{c.roomConversations}</h3>{!room.closed && <button className={primary} onClick={() => setShowNewThread(value => !value)}><Plus size={16} aria-hidden="true" />{showNewThread ? c.closeForm : c.newThread}</button>}</div>{showNewThread && !room.closed && <form className="space-y-3 rounded-2xl border border-cyan-200/20 bg-cyan-200/[0.035] p-4" onSubmit={event => { event.preventDefault(); const text = JSON.stringify(threadDraft); void mutate("create_thread", { room_id: roomId, ...threadDraft, request_id: requestId(`thread:${roomId}`, text) }, result => { requests.current.delete(`thread:${roomId}`); setThreadDrafts(current => ({ ...current, [roomId]: { title: "", text: "" } })); if (routeNow.current.roomId === roomId && routeNow.current.threadId === threadId) navigate(roomId, result.thread_id); setNotice(c.saved); }); }}><label className="block space-y-2 text-sm"><span>{c.threadTitle}</span><input ref={threadTitleField} required maxLength={140} className={input} placeholder={c.exampleQuestion} value={threadDraft.title} onChange={event => updateThreadDraft("title", event.target.value)} /></label><label className="block space-y-2 text-sm"><span>{c.threadPrompt}</span><textarea required maxLength={4000} rows={4} className={input} value={threadDraft.text} onChange={event => updateThreadDraft("text", event.target.value)} /></label><p className="text-xs text-slate-400">{c.draftHelp}</p><button className={primary} disabled={busy}>{busy ? c.loading : c.post}</button></form>}
          {threads.map(item => <div key={item.id} className={`rounded-2xl border ${item.pinned ? "border-fuchsia-200/25 bg-fuchsia-200/5" : "border-white/10 bg-white/[0.025]"}`}><button type="button" className="w-full p-4 text-left focus-visible:outline-2 focus-visible:outline-cyan-200" onClick={() => navigate(roomId, item.id)}>{item.pinned && <span className="mb-2 flex items-center gap-1 text-xs text-fuchsia-200"><Pin size={12} aria-hidden="true" />{c.pinned}</span>}<span className="block font-semibold text-white">{item.title}</span><span className="mt-2 block text-xs text-slate-400">{item.alias} · {item.message_count || 0} {(item.message_count || 0) === 1 ? c.messageSingular : c.messageCount} · {timestamp(item.last_activity || item.created_at)}</span></button>{roomResult.can_manage && <button className="mb-2 ml-4 inline-flex min-h-9 items-center gap-2 px-1 text-xs text-fuchsia-200" disabled={busy} onClick={() => void mutate("pin", { room_id: roomId, thread_id: item.id, pinned: !item.pinned }, () => setNotice(c.updated))}><Pin size={12} aria-hidden="true" />{item.pinned ? c.unpin : c.pin}</button>}</div>)}{!threads.length && <div className="py-8"><p className="font-semibold text-slate-200">{c.noThreads}</p><p className="mt-2 text-sm leading-6 text-slate-400">{room.closed ? c.readOnlyHint : c.firstThread}</p></div>}{roomResult.has_more && <button className={secondary} onClick={() => void loadRoom(threads.length)}>{c.loadMore}</button>}</div> : <div className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-white/10 bg-[#251e35] px-4 py-3 sm:px-6"><button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm text-cyan-200" onClick={() => navigate(roomId)}><ArrowLeft size={14} aria-hidden="true" />{c.backThreads}</button><p className="mt-1 truncate text-xs text-fuchsia-100">{room.name}</p><h1 className="qa-display mt-1 line-clamp-2 text-base font-semibold sm:text-lg">{thread?.title || c.conversations}</h1></div>
          <div ref={messageBox} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6" role="log" aria-label={thread?.title || c.conversations} aria-live="off">{olderMessages && <button className={`${secondary} mx-auto flex`} disabled={messageLoading} onClick={() => void loadMessages(messages[0])}>{messageLoading ? c.loading : c.older}</button>}{visibleMessages.map((message, index) => <article key={message.id} ref={index === visibleMessages.length-1 ? lastMessage : null} className={`max-w-[94%] rounded-2xl border p-4 sm:max-w-[88%] ${message.user_id === userId ? "ml-auto border-cyan-200/20 bg-cyan-200/[0.07]" : "border-white/10 bg-white/[0.035]"}`}><div className="flex flex-wrap items-center justify-between gap-2">{message.user_id ? <Link href={profileLink(message.user_id)} className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-cyan-100 hover:underline">{message.user_id === userId ? c.you : message.alias}{[...new Set((message.ambassador_roles || []).filter(role => ["city", "venue"].includes(role)))].map(role => <AmbassadorBadge key={role} role={role} />)}</Link> : <span className="text-sm font-semibold text-slate-200">{message.alias}</span>}<time className="text-[11px] text-slate-400" dateTime={message.created_at}>{timestamp(message.created_at)}</time></div>{message.reply_to && <p className="mt-2 border-l-2 border-fuchsia-200/30 pl-3 text-xs text-slate-400">{c.replying} · {messages.find(item => item.id === message.reply_to)?.alias || c.conversations}</p>}<p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6 text-slate-100">{message.text}</p><div className="mt-3 flex flex-wrap gap-4">{!room.closed && <button type="button" className="inline-flex min-h-9 items-center gap-1 text-xs text-cyan-200" onClick={() => setReply({ id: message.id, alias: message.alias, text: message.text })}><MessageCircle size={13} aria-hidden="true" />{c.reply}</button>}{onReport && <button type="button" className="inline-flex min-h-9 items-center gap-1 text-xs text-slate-400 hover:text-rose-200" onClick={() => onReport({ targetType: "community-message", targetId: message.id, title: thread?.title || room.name })}><Flag size={12} aria-hidden="true" />{c.report}</button>}</div></article>)}{!visibleMessages.length && <p className="py-6 text-sm text-slate-400" role="status">{messageLoading ? c.loading : c.noMessages}</p>}</div>
          {room.closed ? <p className="border-t border-white/10 p-5 text-sm text-slate-400">{c.readOnlyHint}</p> : <form ref={composer} className="z-10 shrink-0 space-y-2 border-t border-cyan-200/15 bg-[#251e35] p-3 shadow-[0_-8px_24px_rgba(0,0,0,.2)] sm:p-4" onSubmit={event => { event.preventDefault(); const text = draft.trim(); if (!text) return; void mutate("send", { room_id: roomId, thread_id: threadId, text, reply_to: reply?.id || null, request_id: requestId(`send:${threadId}`, `${reply?.id || ""}:${text}`) }, async () => { requests.current.delete(`send:${threadId}`); setDrafts(current => ({ ...current, [threadId]: "" })); if (routeNow.current.roomId === roomId && routeNow.current.threadId === threadId) { setReply(null); jumpToLatest.current = true; await loadMessages(); } setNotice(c.sent); }); }}>{reply && <div className="flex items-start justify-between gap-3 rounded-xl border-l-2 border-fuchsia-200/40 bg-white/5 px-3 py-2"><p className="min-w-0 text-xs text-fuchsia-100">{c.replying} {reply.alias}<span className="mt-1 block truncate text-slate-400">{reply.text}</span></p><button type="button" aria-label={c.cancel} className="flex h-9 w-9 shrink-0 items-center justify-center text-slate-300" onClick={() => setReply(null)}><X size={15} aria-hidden="true" /></button></div>}<label className="block"><span className="sr-only">{c.write}</span><textarea required maxLength={4000} rows={2} className={`${input} max-h-[20dvh] resize-none`} placeholder={c.write} value={draft} onChange={event => setDrafts(current => ({ ...current, [threadId]: event.target.value }))} /></label><div className="flex flex-wrap items-center justify-between gap-3"><p className="hidden text-xs text-slate-400 sm:block">{c.draftHelp}</p><button className={`${primary} ml-auto`} disabled={busy || !draft.trim()}><Send size={15} aria-hidden="true" />{busy ? c.loading : c.send}</button></div></form>}
        </div>}
      </div>}</div>}
    </div>
    <p role="status" aria-live="polite" className="text-sm text-cyan-100">{notice}</p>
  </section>;
}
