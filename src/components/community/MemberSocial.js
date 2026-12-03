"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Flag, MapPin, MessageCircle, Search, ShieldBan, UserPlus, Users, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/components/i18n/LocaleProvider";
import AmbassadorBadge from "@/components/ambassador/AmbassadorBadge";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { memberPeopleCopy as memberSocialCopy } from "@/lib/memberPeopleCopy";
import { PRIVACY_CHANGED, privacyCall, privacyChanged, privateAvatar } from "@/lib/memberPrivacy";

const panel = "rounded-3xl border border-white/10 bg-[#211b30]/80 p-5 sm:p-7";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-cyan-200 px-4 py-2.5 text-sm font-semibold text-[#111724] transition-colors hover:bg-cyan-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:border-fuchsia-200/50 hover:bg-fuchsia-200/10 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200";
const field = "mt-2 min-h-12 w-full rounded-xl border border-white/20 bg-[#141625] px-4 py-3 text-base text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-cyan-200";
const PAGE_SIZE = 50;

function useMemberState(previewState) {
  const auth = useAuth();
  const user = previewState ? { id: previewState.profile?.user_id || "preview-viewer" } : auth.user;
  const isLoading = previewState ? false : auth.isLoading;
  const userId = user?.id || "";
  const [result, setResult] = useState({ state: null, error: false, owner: "" });
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    if (!userId || previewState) return;
    try {
      const state = await privacyCall("state");
      if (request === sequence.current) setResult({ state, owner: userId, error: false });
    } catch {
      if (request === sequence.current) setResult({ state: null, owner: userId, error: true });
    }
  }, [userId, previewState]);

  useEffect(() => {
    if (previewState) return;
    const cancelPending = () => { sequence.current++; };
    const clear = () => {
      cancelPending();
      setResult({ state: null, error: false, owner: "" });
    };
    queueMicrotask(() => { if (user?.id) void refresh(); else clear(); });
    window.addEventListener(PRIVACY_CHANGED, refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", clear);
    return () => {
      cancelPending();
      window.removeEventListener(PRIVACY_CHANGED, refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", clear);
    };
  }, [refresh, user?.id, previewState]);

  return {
    user,
    isLoading,
    state: previewState || (result.owner === user?.id ? result.state : null),
    error: !previewState && result.owner === user?.id && result.error,
    refresh,
  };
}

function MemberAvatar({ path, alias = "", large = false, preview = false }) {
  const [image, setImage] = useState({ path: "", url: "" });
  useEffect(() => {
    let active = true;
    if (path && !preview) {
      void privateAvatar(path)
        .then(url => { if (active) setImage({ path, url }); })
        .catch(() => { if (active) setImage({ path, url: "" }); });
    }
    return () => { active = false; };
  }, [path, preview]);
  const url = path && image.path === path ? image.url : "";
  const initials = alias.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden border border-white/20 bg-gradient-to-br from-cyan-200 to-fuchsia-200 font-semibold text-[#211b33] ${large ? "h-28 w-28 rounded-[30px] text-4xl sm:h-32 sm:w-32" : "h-16 w-16 rounded-2xl text-xl"}`}>
      {url ? (
        // Signed URLs are short-lived and must use the private storage access policy.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alias} className="h-full w-full object-cover" onError={() => setImage({ path, url: "" })} />
      ) : <span aria-hidden="true">{initials || "·"}</span>}
    </span>
  );
}

function MemberName({ profile, large = false }) {
  const roles = Array.isArray(profile.ambassador_roles) ? profile.ambassador_roles : [];
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {large ? <h2 className="qa-display break-words text-3xl font-semibold tracking-tight sm:text-4xl">{profile.alias}</h2> : <h3 className="min-w-0 break-words text-lg font-semibold">{profile.alias}</h3>}
      {[...new Set(roles)].filter(role => ["city", "venue"].includes(role)).map(role => <AmbassadorBadge key={role} role={role} />)}
    </div>
  );
}

function Interests({ values, limit }) {
  const items = Array.isArray(values) ? values.filter(value => typeof value === "string" && value.trim()).slice(0, limit) : [];
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map(value => <li key={value} className="rounded-full border border-fuchsia-200/20 bg-fuchsia-200/[0.07] px-3 py-1 text-xs leading-5 text-fuchsia-100">{value}</li>)}
    </ul>
  );
}

function relationshipFor(profile, contacts = []) {
  if (profile.relationship) return profile.relationship;
  if (profile.contact) return "friend";
  const contact = contacts.find(item => item.user_id === profile.user_id);
  if (contact?.state === "accepted") return "friend";
  if (contact?.state === "pending") return contact.incoming ? "pending_received" : "pending_sent";
  return "none";
}

function ConnectionActions({ relationship, onAction, busy, copy }) {
  if (relationship === "friend") {
    return <span className="inline-flex min-h-11 items-center gap-2 text-sm text-cyan-200"><Check size={16} aria-hidden="true" />{copy.friends}</span>;
  }
  if (relationship === "pending_sent") {
    return <button type="button" className={secondary} disabled={busy} onClick={() => onAction("revoke")}><X size={15} aria-hidden="true" />{copy.cancel}</button>;
  }
  if (relationship === "pending_received") {
    return (
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={busy} onClick={() => onAction("accept")}><Check size={16} aria-hidden="true" />{copy.accept}</button>
        <button type="button" className={secondary} disabled={busy} onClick={() => onAction("decline")}>{copy.decline}</button>
      </div>
    );
  }
  return <button type="button" className={secondary} disabled={busy} onClick={() => onAction("request")}><UserPlus size={16} aria-hidden="true" />{busy ? copy.sending : copy.add}</button>;
}

export function PrivateMemberProfile({ target: selectedTarget, onBack, previewState, previewProfile }) {
  const { locale } = useLocale();
  const copy = memberSocialCopy(locale);
  const previewMode = Boolean(previewState || previewProfile);
  const target = selectedTarget || previewProfile?.user_id || "";
  const { user, state } = useMemberState(previewState);
  const userId = user?.id || "";
  const [result, setResult] = useState({ profile: null, owner: "", target: "", failed: false });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("unwanted_contact");
  const [details, setDetails] = useState("");
  const sequence = useRef(0);
  const overview = useRef(null);
  useEffect(() => {
    overview.current?.focus();
  }, [target]);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    if (!userId || !target || previewMode) return;
    setLoading(true);
    try {
      const profile = await privacyCall("profile", { target });
      if (request === sequence.current) setResult({ profile, owner: userId, target, failed: false });
    } catch {
      if (request === sequence.current) setResult({ profile: null, owner: userId, target, failed: true });
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [target, userId, previewMode]);

  useEffect(() => {
    if (previewMode) return;
    const cancelPending = () => { sequence.current++; };
    const clear = () => {
      cancelPending();
      setResult({ profile: null, owner: "", target: "", failed: false });
    };
    queueMicrotask(() => { if (user?.id) void load(); else { clear(); setLoading(false); } });
    window.addEventListener(PRIVACY_CHANGED, load);
    window.addEventListener("focus", load);
    window.addEventListener("online", load);
    window.addEventListener("offline", clear);
    return () => {
      cancelPending();
      window.removeEventListener(PRIVACY_CHANGED, load);
      window.removeEventListener("focus", load);
      window.removeEventListener("online", load);
      window.removeEventListener("offline", clear);
    };
  }, [load, user?.id, previewMode]);

  const profile = previewProfile || (result.owner === user?.id && result.target === target ? result.profile : null);
  const act = async (name, args, success) => {
    if (previewMode) return;
    setBusy(true);
    setNotice("");
    try {
      await privacyCall(name, args);
      if (name === "block") setResult({ profile: null, owner: user.id, target, failed: false });
      if (name === "report") { setReportOpen(false); setDetails(""); }
      setNotice(success);
      privacyChanged();
    } catch { setNotice(copy.error); }
    finally { setBusy(false); }
  };
  const relationship = profile ? relationshipFor(profile, state?.contacts) : "none";
  const ownProfile = target === user?.id;
  const local = path => toLocalePath(path, locale);

  return (
    <section ref={overview} tabIndex={-1} className="space-y-5 text-white outline-none" aria-label={copy.signedIn}>
      {onBack ? (
        <button type="button" onClick={onBack} className={`${secondary} mb-1`}><ArrowLeft size={16} aria-hidden="true" />{copy.back}</button>
      ) : <Link href={local("/community?view=discovery")} className={secondary}><ArrowLeft size={16} aria-hidden="true" />{copy.back}</Link>}
      {loading && !previewMode && !profile ? <p role="status" className={panel}>{copy.loading}</p> : !profile ? (
        <div className={panel}><p>{copy.unavailable}</p>{result.failed && <button className={`${secondary} mt-4`} onClick={() => void load()}>{copy.retry}</button>}</div>
      ) : (
        <article className="overflow-hidden rounded-[30px] border border-white/15 bg-[#1a192a] shadow-[0_24px_70px_rgba(0,0,0,0.22)]">
          <header className="bg-[radial-gradient(ellipse_at_100%_0%,rgba(217,70,239,.22),transparent_65%),linear-gradient(130deg,#263347,#291f3b)] p-6 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <MemberAvatar path={profile.avatar_path} alias={profile.alias} large preview={previewMode} />
              <div className="min-w-0 flex-1 space-y-3">
                <MemberName profile={profile} large />
                {profile.shared_pronouns && <p className="text-sm text-fuchsia-100">{profile.shared_pronouns}</p>}
                {profile.discovery_city && <p className="flex items-center gap-2 text-sm text-cyan-100"><MapPin size={16} aria-hidden="true" />{profile.discovery_city}</p>}
                {relationship === "friend" && <p className="flex items-center gap-2 text-sm text-cyan-200"><Check size={16} aria-hidden="true" />{copy.friends}</p>}
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {ownProfile ? <Link href={local("/privacy-settings")} className={primary}>{copy.settings}</Link> : <>
                <Link href={local(`/messages?user=${encodeURIComponent(target)}`)} prefetch={!previewMode} onClick={event => { if (previewMode) event.preventDefault(); }} className={primary}><MessageCircle size={17} aria-hidden="true" />{copy.message}</Link>
                <ConnectionActions relationship={relationship} copy={copy} busy={busy} onAction={action => void act("contact", { target, action }, copy.connectionSaved)} />
              </>}
            </div>
          </header>
          <div className="space-y-7 p-6 sm:p-8">
            {profile.bio && <section><h3 className="mb-3 text-sm font-semibold text-fuchsia-200">{copy.about}</h3><p className="whitespace-pre-wrap break-words text-base leading-7 text-slate-100">{profile.bio}</p></section>}
            {Array.isArray(profile.interests) && profile.interests.length > 0 && <section><h3 className="mb-3 text-sm font-semibold text-fuchsia-200">{copy.interests}</h3><Interests values={profile.interests} /></section>}
            {profile.email && <section><h3 className="mb-2 text-sm font-semibold text-fuchsia-200">{copy.email}</h3><a href={`mailto:${profile.email}`} className="break-all text-sm text-cyan-200 underline underline-offset-4">{profile.email}</a></section>}
            {!ownProfile && <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-5">
              {relationship === "friend" && <button type="button" disabled={busy} onClick={() => void act("contact", { target, action: "revoke" }, copy.connectionSaved)} className="min-h-11 text-sm text-slate-300 hover:text-white">{copy.remove}</button>}
              <button type="button" disabled={busy} onClick={() => void act("block", { target, blocked: true }, copy.blocked)} className="inline-flex min-h-11 items-center gap-2 text-sm text-rose-200"><ShieldBan size={15} aria-hidden="true" />{copy.block}</button>
              <button type="button" aria-expanded={reportOpen} onClick={() => setReportOpen(value => !value)} className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-300"><Flag size={15} aria-hidden="true" />{copy.report}</button>
            </div>}
            {reportOpen && <form className="space-y-4 rounded-2xl border border-white/10 bg-black/10 p-4" onSubmit={event => { event.preventDefault(); void act("report", { target, reason, details }, copy.reported); }}>
              <label className="block text-sm">{copy.reason}<select className={field} value={reason} onChange={event => setReason(event.target.value)}>{["stalking", "outing", "impersonation", "unwanted_contact", "other"].map(value => <option key={value} value={value}>{copy[value]}</option>)}</select></label>
              <label className="block text-sm">{copy.details}<textarea className={field} value={details} maxLength={1000} rows={3} onChange={event => setDetails(event.target.value)} /></label>
              <button type="submit" disabled={busy} className={primary}>{copy.sendReport}</button>
            </form>}
          </div>
        </article>
      )}
      <p role="status" aria-live="polite" className="text-sm text-cyan-100">{notice}</p>
    </section>
  );
}

export function PrivateMemberDirectory({ previewState, previewRows } = {}) {
  const { locale } = useLocale();
  const copy = memberSocialCopy(locale);
  const previewMode = Boolean(previewState || previewRows);
  const { user, state, error, isLoading, refresh } = useMemberState(previewState);
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [criteria, setCriteria] = useState({ query: "", city: "", category: "all" });
  const [storedRows, setRows] = useState([]);
  const [resultCriteria, setResultCriteria] = useState(null);
  const matchesPreview = profile => {
    const friend = relationshipFor(profile, state?.contacts) === "friend";
    const roles = profile.ambassador_roles || [];
    const category = criteria.category;
    return (!criteria.query || profile.alias.toLowerCase().includes(criteria.query.toLowerCase()))
      && (!criteria.city || profile.discovery_city?.toLowerCase() === criteria.city.toLowerCase())
      && (category === "all" || (category === "friends" && friend)
        || (category === "support" && profile.is_support)
        || (["city", "venue"].includes(category) && roles.includes(category))
        || (category === "other" && !friend && !profile.is_support && !roles.some(role => ["city", "venue"].includes(role))));
  };
  const currentResults = JSON.stringify(resultCriteria) === JSON.stringify(criteria);
  const rows = previewMode ? (previewRows || []).filter(matchesPreview) : currentResults ? storedRows : [];
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [requesting, setRequesting] = useState("");
  const [selected, setSelected] = useState("");
  const sequence = useRef(0);
  const eligible = Boolean(state?.eligible && state?.profile_complete);

  const search = useCallback(async (filters, nextPage = 0) => {
    if (previewMode) return;
    const request = ++sequence.current;
    setLoading(true);
    setFailed(false);
    try {
      const data = await privacyCall("search_people", { query_text: filters.query, city: filters.city, page: nextPage, category: filters.category });
      if (request !== sequence.current) return;
      const next = Array.isArray(data) ? data.filter(row => row?.user_id && row.alias) : [];
      setResultCriteria(filters);
      setRows(previous => nextPage === 0 ? next : [...new Map([...previous, ...next].map(row => [row.user_id, row])).values()]);
      setPage(nextPage);
      setHasMore(nextPage < 49 && Array.isArray(data) && data.length === PAGE_SIZE);
    } catch {
      if (request === sequence.current) { setResultCriteria(filters); setFailed(true); if (nextPage === 0) setRows([]); }
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [previewMode]);

  useEffect(() => {
    if (previewMode) return;
    const cancelPending = () => { sequence.current++; };
    const clear = () => { cancelPending(); setRows([]); setHasMore(false); };
    const reload = () => {
      if (selected) return;
      if (eligible) void search(criteria);
      else clear();
    };
    queueMicrotask(reload);
    window.addEventListener("focus", reload);
    window.addEventListener("online", reload);
    window.addEventListener("offline", clear);
    window.addEventListener(PRIVACY_CHANGED, reload);
    return () => {
      cancelPending();
      window.removeEventListener("focus", reload);
      window.removeEventListener("online", reload);
      window.removeEventListener("offline", clear);
      window.removeEventListener(PRIVACY_CHANGED, reload);
    };
  }, [eligible, criteria, search, selected, user?.id, previewMode]);

  const contact = async (target, action) => {
    if (previewMode) return;
    setRequesting(target);
    setNotice("");
    try {
      await privacyCall("contact", { target, action });
      const relationship = action === "request" ? "pending_sent" : action === "accept" ? "friend" : "none";
      setRows(previous => previous.map(row => row.user_id === target ? { ...row, relationship } : row));
      setNotice(copy.connectionSaved);
      privacyChanged();
    } catch { setNotice(copy.error); }
    finally { setRequesting(""); }
  };
  const local = path => toLocalePath(path, locale);
  const incoming = (state?.contacts || []).filter(item => item.state === "pending" && item.incoming);
  const filters = [["all", copy.allFilter], ["friends", copy.friendsFilter], ["city", copy.cityFilter], ["venue", copy.venueFilter], ["other", copy.otherFilter], ["support", copy.supportFilter]];
  const searching = loading || (!previewMode && !currentResults);

  if (selected) return <PrivateMemberProfile key={selected} target={selected} previewState={previewState} previewProfile={previewMode ? rows.find(row => row.user_id === selected) : undefined} onBack={() => { setSelected(""); void refresh(); }} />;
  return (
    <section className="space-y-6 text-white">
      <header className="rounded-[30px] border border-white/10 bg-[radial-gradient(ellipse_at_100%_0%,rgba(217,70,239,.2),transparent_65%),linear-gradient(135deg,#253448,#261c36)] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-xl"><h2 className="qa-display text-3xl font-semibold tracking-tight sm:text-4xl">{copy.title}</h2><p className="mt-3 text-base leading-7 text-slate-200">{copy.intro}</p></div>
          {user && <Link href={local("/privacy-settings")} className={secondary}>{copy.settings}<ArrowRight size={16} aria-hidden="true" /></Link>}
        </div>
      </header>

      {isLoading || (user && !state && !error) ? <p className={panel} role="status">{copy.loading}</p> : !user ? (
        <div className={panel}><Link className={primary} href={local("/?join=true")}>{copy.signIn}</Link></div>
      ) : error ? <div className={panel} role="alert"><p>{copy.error}</p><button className={`${secondary} mt-4`} onClick={() => void refresh()}>{copy.retry}</button></div> : !eligible ? (
        <div className={panel}><p className="text-sm leading-6 text-slate-200">{copy.complete}</p><Link className={`${primary} mt-4`} href={local("/privacy-settings?onboarding=1")}>{copy.settings}</Link></div>
      ) : <>
        {incoming.length > 0 && <section className={panel}><h3 className="flex items-center gap-2 text-lg font-semibold"><Users size={18} className="text-fuchsia-200" aria-hidden="true" />{copy.requests}</h3><div className="mt-3 divide-y divide-white/10">{incoming.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><button type="button" className="min-h-11 text-left font-semibold text-cyan-100 hover:underline" onClick={() => setSelected(item.user_id)}>{item.alias}</button><ConnectionActions relationship="pending_received" copy={copy} busy={Boolean(requesting)} onAction={action => void contact(item.user_id, action)} /></div>)}</div></section>}
        <div role="group" aria-label={copy.filterLabel} className="flex max-w-full gap-2 overflow-x-auto rounded-2xl border border-white/10 bg-[#181626] p-2 pb-3">
          {filters.map(([value, label]) => <button key={value} type="button" aria-pressed={criteria.category === value} onClick={() => { setFailed(false); setCriteria({ query: query.trim(), city: city.trim(), category: value }); }} className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 ${criteria.category === value ? "border-cyan-200 bg-cyan-200 text-[#111724]" : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-fuchsia-200/50 hover:bg-fuchsia-200/10"}`}>{label}</button>)}
        </div>
        <form className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_auto]" onSubmit={event => { event.preventDefault(); setFailed(false); setCriteria(current => ({ ...current, query: query.trim(), city: city.trim() })); }}>
          <label className="block text-sm font-medium text-slate-200">{copy.search}<input className={field} value={query} maxLength={80} onChange={event => setQuery(event.target.value)} autoComplete="off" /></label>
          <label className="block text-sm font-medium text-slate-200">{copy.city}<input className={field} value={city} placeholder={copy.cityHint} maxLength={80} onChange={event => setCity(event.target.value)} autoComplete="off" /></label>
          <button type="submit" className={`${primary} min-h-12`} disabled={loading}><Search size={17} aria-hidden="true" />{copy.searchButton}</button>
        </form>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy={searching}>
          {rows.map(profile => <article key={profile.user_id} className="flex min-w-0 flex-col rounded-3xl border border-white/10 bg-gradient-to-br from-[#242033] to-[#181b2a] p-5">
            <button type="button" className="flex w-full items-center gap-4 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200" onClick={() => setSelected(profile.user_id)}>
              <MemberAvatar path={profile.avatar_path} alias={profile.alias} preview={previewMode} />
              <div className="min-w-0 flex-1"><MemberName profile={profile} />{profile.shared_pronouns && <p className="mt-1 text-xs text-fuchsia-100">{profile.shared_pronouns}</p>}</div>
            </button>
            {profile.is_support && <span className="mt-3 self-start rounded-full border border-cyan-200/25 bg-cyan-200/10 px-3 py-1 text-xs font-semibold text-cyan-100">{copy.supportFilter}</span>}
            {profile.ambassador_scopes?.length > 0 && <ul className="mt-3 space-y-1 text-xs leading-5 text-fuchsia-100">{profile.ambassador_scopes.filter(scope => scope.role === "city" ? scope.city : scope.venue_name).map((scope, index) => <li key={`${scope.role}-${index}`}>{scope.role === "city" ? "CA" : "VA"} · <span className={scope.role === "city" ? "capitalize" : ""}>{scope.role === "city" ? scope.city.replaceAll("-", " ") : scope.venue_name}</span></li>)}</ul>}
            {profile.discovery_city && <p className="mt-4 flex items-center gap-2 text-sm text-cyan-100"><MapPin size={14} className="shrink-0" aria-hidden="true" />{profile.discovery_city}</p>}
            {profile.bio && <p className="mt-3 line-clamp-3 break-words text-sm leading-6 text-slate-300">{profile.bio}</p>}
            <div className="mt-4"><Interests values={profile.interests} limit={4} /></div>
            <div className="mt-auto pt-5">
              <button type="button" onClick={() => setSelected(profile.user_id)} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-cyan-200 hover:underline">{copy.profile}<ArrowRight size={15} aria-hidden="true" /></button>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
                <Link href={local(`/messages?user=${encodeURIComponent(profile.user_id)}`)} prefetch={!previewMode} onClick={event => { if (previewMode) event.preventDefault(); }} className={primary}><MessageCircle size={16} aria-hidden="true" />{copy.message}</Link>
                <ConnectionActions relationship={relationshipFor(profile, state.contacts)} copy={copy} busy={Boolean(requesting)} onAction={action => void contact(profile.user_id, action)} />
              </div>
            </div>
          </article>)}
        </div>
        <p role="status" aria-live="polite" className="text-sm text-slate-300">{searching ? copy.loading : failed ? copy.error : !rows.length ? copy.emptyFiltered : ""}</p>
        {!searching && !failed && !rows.length && <button type="button" className={secondary} onClick={() => { setQuery(""); setCity(""); setCriteria({ query: "", city: "", category: "all" }); }}>{copy.resetFilters}</button>}
        {failed && <button type="button" className={secondary} onClick={() => void search(criteria, rows.length ? page + 1 : 0)}>{copy.retry}</button>}
        {hasMore && currentResults && !failed && <button type="button" className={secondary} disabled={loading} onClick={() => void search(criteria, page + 1)}>{copy.more}<ArrowRight size={16} aria-hidden="true" /></button>}
      </>}
      <p role="status" aria-live="polite" className="text-sm text-cyan-100">{notice}</p>
    </section>
  );
}
