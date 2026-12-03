"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, Inbox, MailOpen, Menu, MessageCircle, MessageSquarePlus, ShieldCheck, Users, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { memberPrivacyCopy } from "@/lib/memberPrivacyCopy";
import { PRIVACY_CHANGED, privacyCall, privacyChanged } from "@/lib/memberPrivacy";
import PrivateEventRequests from "@/components/community/PrivateEventRequests";
import { resolveAdminAccess } from "@/lib/adminAccess";
import { supabase } from "@/lib/supabase";
import MessagePushControl from "@/components/messaging/MessagePushControl";
import { messageRequestCopy } from "@/lib/memberPeopleCopy";
import { toLocalePath } from "@/lib/i18n/localeRouting";

const name = (p, fallback) => p?.is_admin ? "Queer Atlas Admin" : p?.member_name || p?.alias || fallback;
const snippet = (v, fallback) => String(v || "").replace(/\s+/g, " ").trim() || fallback;
const when = (v) => { const d = new Date(v); return !v || Number.isNaN(+d) ? "" : new Intl.DateTimeFormat(undefined, d.toDateString() === new Date().toDateString() ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric" }).format(d); };
const mint = "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#80D4C4] px-4 py-2 text-sm font-semibold text-[#0B1220] transition hover:bg-[#a0eadc] disabled:opacity-50";

export default function PrivateMessages() { const { user } = useAuth(); return <Workspace key={user?.id || "guest"} />; }

function MessageHistory({ messages, userId, label }) {
  const list = useRef(null);
  const following = useRef(true);
  const latest = messages.at(-1);

  useEffect(() => {
    if (list.current && (following.current || latest?.sender_id === userId)) {
      list.current.scrollTop = list.current.scrollHeight;
    }
  }, [latest?.id, latest?.sender_id, userId]);

  return (
    <ol
      ref={list}
      aria-label={label}
      tabIndex={0}
      onScroll={({ currentTarget }) => {
        following.current = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 32;
      }}
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-y-contain px-4 py-5 [scrollbar-gutter:stable] focus-visible:outline-[#80D4C4] sm:px-6"
    >
      {messages.map(message => (
        <li key={message.id} className={`max-w-[88%] shrink-0 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl px-4 py-3 text-sm leading-6 ${message.sender_id === userId ? "ml-auto rounded-br-md bg-[#80D4C4]/15" : "rounded-bl-md bg-[#B9AAF0]/12"}`}>
          <p>{message.body}</p>
          <time className="mt-1 block text-[10px] text-white/42">{when(message.created_at)}</time>
        </li>
      ))}
    </ol>
  );
}

function Workspace() {
  const params = useSearchParams();
  const { user, isLoading } = useAuth();
  const { locale, t } = useLocale();
  const copy = memberPrivacyCopy(locale);
  const requestCopy = messageRequestCopy(locale);
  const id = user?.id || "";
  const email = user?.email || "";
  const [target, setTarget] = useState(params.get("user") || "");
  const [threads, setThreads] = useState([]);
  const [peers, setPeers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [state, setState] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [targetLoading, setTargetLoading] = useState(Boolean(params.get("user")));
  const [folder, setFolder] = useState("inbox");
  const [mobile, setMobile] = useState(params.get("user") ? "detail" : "list");
  const [drawer, setDrawer] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const generation = useRef(0);
  const local = path => toLocalePath(path, locale);

  const read = useCallback(async (threadId) => {
    if (!threadId) return;
    const { error } = await supabase.rpc("qa_mark_thread_read", { target_thread_id: threadId });
    if (error) throw error;
    window.dispatchEvent(new Event("qa:messages-read"));
  }, []);

  const refresh = useCallback(async () => {
    const request = ++generation.current;
    if (!id) return;
    try {
      const [own, access] = await Promise.all([privacyCall("state"), resolveAdminAccess({ email })]);
      if (request !== generation.current) return;
      setState(own);
      setAdmin(Boolean(access?.isAdmin));
      if (!own?.eligible && !access?.isAdmin) {
        setThreads([]);
        setPeers([]);
        setMessages([]);
        setSelectedProfile(null);
        return;
      }
      const [threadRows, peerRows] = await Promise.all([privacyCall("threads"), privacyCall("message_peers")]);
      if (request !== generation.current) return;
      const nextThreads = Array.isArray(threadRows) ? threadRows : [];
      const nextPeers = Array.isArray(peerRows) ? peerRows : [];
      let profile = [...nextPeers, ...nextThreads].find(person => person.user_id === target) || null;
      if (target && !profile) profile = await privacyCall("profile", { target });
      const history = target && profile ? await privacyCall("messages", { target }) : [];
      if (request !== generation.current) return;
      setThreads(nextThreads);
      setPeers(nextPeers);
      setSelectedProfile(profile ? { ...profile, user_id: target } : null);
      setMessages(Array.isArray(history) ? history.slice().reverse() : []);
      setFailed(false);
      const active = nextThreads.find(thread => thread.user_id === target);
      if (active?.id && active.request_status !== "pending" && Number(active.unread_count)) {
        await read(active.id);
        if (request === generation.current) {
          setThreads(previous => previous.map(thread => thread.id === active.id ? { ...thread, unread_count: 0 } : thread));
        }
      }
    } catch {
      if (request === generation.current) setFailed(true);
    } finally {
      if (request === generation.current) setTargetLoading(false);
    }
  }, [email, id, read, target]);

  useEffect(() => {
    const run = () => { if (document.visibilityState === "visible") void refresh(); };
    const clear = () => {
      generation.current++;
      setState(null);
      setThreads([]);
      setPeers([]);
      setMessages([]);
      setSelectedProfile(null);
    };
    run();
    const timer = setInterval(run, 10000);
    window.addEventListener(PRIVACY_CHANGED, run);
    window.addEventListener("online", run);
    window.addEventListener("offline", clear);
    return () => {
      clearInterval(timer);
      window.removeEventListener(PRIVACY_CHANGED, run);
      window.removeEventListener("online", run);
      window.removeEventListener("offline", clear);
      clear();
    };
  }, [refresh]);

  useEffect(() => {
    const requested = params.get("user") || "";
    if (requested === target) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setTarget(requested);
      setSelectedProfile(null);
      setMessages([]);
      setBody("");
      setNotice("");
      setMobile(requested ? "detail" : "list");
      setTargetLoading(Boolean(requested));
    });
    return () => { active = false; };
  }, [params, target]);

  const open = async (person) => {
    if (busy) return;
    const thread = threads.find(item => item.user_id === person.user_id);
    try {
      if (thread?.request_status !== "pending" && Number(thread?.unread_count)) await read(thread.id);
      setMessages([]);
      setSelectedProfile(null);
      setBody("");
      setNotice("");
      setTargetLoading(true);
      setTarget(person.user_id);
      setFolder("inbox");
      setMobile("detail");
      window.history.pushState({}, "", local(`/messages?user=${encodeURIComponent(person.user_id)}`));
    } catch { setFailed(true); }
  };
  const back = () => {
    setTarget("");
    setSelectedProfile(null);
    setMessages([]);
    setBody("");
    setMobile(folder === "requests" ? "requests" : "list");
    window.history.pushState({}, "", local("/messages"));
  };
  const send = async (event) => {
    event.preventDefault();
    if (!body.trim() || busy || !target) return;
    setBusy(true);
    setNotice("");
    try {
      await privacyCall("send", { target, message_body: body });
      if (new URLSearchParams(window.location.search).get("user") === target) setBody("");
      privacyChanged();
    } catch { setFailed(true); }
    finally { setBusy(false); }
  };
  const block = async (blockedTarget = target) => {
    if (!blockedTarget) return;
    setBusy(true);
    try {
      await privacyCall("block", { target: blockedTarget, blocked: true });
      if (blockedTarget === target) back();
      privacyChanged();
    } catch { setFailed(true); }
    finally { setBusy(false); }
  };
  const respond = async (requestTarget, action) => {
    setBusy(true);
    setNotice("");
    try {
      await privacyCall("message_request", { target: requestTarget, action });
      setNotice(action === "accept" ? requestCopy.accepted : requestCopy.declined);
      privacyChanged();
    } catch { setFailed(true); }
    finally { setBusy(false); }
  };

  const people = useMemo(() => {
    const friends = (state?.contacts || []).filter(person => person.state === "accepted").map(person => ({ user_id: person.user_id, alias: person.alias }));
    const all = [...friends, ...peers, ...threads];
    return [...new Map(all.filter(person => person?.user_id).map(person => [person.user_id, person])).values()];
  }, [peers, state?.contacts, threads]);
  const contact = people.find(person => person.user_id === target) || (selectedProfile?.user_id === target ? selectedProfile : null);
  const requests = Array.isArray(state?.message_requests) ? state.message_requests : [];
  const request = requests.find(item => item.user_id === target);
  const activeThread = threads.find(thread => thread.user_id === target);
  const isFriend = (state?.contacts || []).some(person => person.user_id === target && person.state === "accepted");
  const approved = admin || contact?.is_admin || isFriend || request?.state === "accepted" || activeThread?.request_status === "accepted" || selectedProfile?.message_status === "accepted";
  const pendingIncoming = !approved && (request?.state === "pending" ? request.incoming : selectedProfile?.message_status === "pending_received");
  const pendingOutgoing = !approved && (request?.state === "pending" ? !request.incoming : selectedProfile?.message_status === "pending_sent");
  const declined = !approved && (request?.state === "declined" || selectedProfile?.message_status === "declined");
  const canCompose = Boolean(contact && !pendingIncoming && !pendingOutgoing && !declined);
  const pendingRequests = requests.filter(item => item.state === "pending");
  const incomingCount = pendingRequests.filter(item => item.incoming).length;
  const inbox = threads.filter(thread => thread.request_status !== "pending");
  const unread = inbox.reduce((sum, thread) => sum + Number(thread.unread_count || 0), 0);
  const visible = folder === "unread" ? inbox.filter(thread => Number(thread.unread_count)) : inbox;
  const eligible = Boolean(id && (state?.profile?.user_id === id || admin));
  const newcomers = people.filter(person => person.is_admin || !threads.some(thread => thread.user_id === person.user_id)).slice(0, 5);
  const selectFolder = (nextFolder) => {
    setFolder(nextFolder);
    setDrawer(false);
    setMobile(nextFolder === "requests" ? "requests" : "list");
  };

  const requestActions = (requestTarget) => (
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className={mint} disabled={busy} onClick={() => void respond(requestTarget, "accept")}>{requestCopy.accept}</button>
      <button type="button" className="min-h-11 rounded-xl border border-white/20 px-4 text-sm" disabled={busy} onClick={() => void respond(requestTarget, "decline")}>{requestCopy.decline}</button>
      <button type="button" className="min-h-11 px-2 text-sm text-rose-200" disabled={busy} onClick={() => void block(requestTarget)}>{t("messages.block", "Block")}</button>
    </div>
  );

  const requestInbox = (
    <div className="space-y-6 p-4">
      <section>
        <h2 className="text-base font-semibold text-fuchsia-100">{requestCopy.title}</h2>
        {!pendingRequests.length && <p className="mt-3 text-sm leading-6 text-slate-400">{requestCopy.empty}</p>}
        <div className="mt-4 space-y-3">
          {pendingRequests.map(item => {
            const thread = threads.find(entry => entry.user_id === item.user_id);
            return (
              <article key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="break-words font-semibold">{item.alias}</p>
                <p className="mt-2 text-xs text-cyan-100">{item.incoming ? requestCopy.incoming : requestCopy.outgoing}</p>
                {thread?.last_message_body && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">{thread.last_message_body}</p>}
                <button type="button" className="mt-3 min-h-11 text-sm font-semibold text-cyan-200 underline underline-offset-4" onClick={() => void open(item)}>{requestCopy.open}</button>
                {item.incoming && requestActions(item.user_id)}
              </article>
            );
          })}
        </div>
      </section>
      <section className="border-t border-white/10 pt-5"><h2 className="mb-4 text-base font-semibold text-fuchsia-100">{requestCopy.events}</h2><PrivateEventRequests /></section>
    </div>
  );

  const folders = (
    <nav className="space-y-1 p-3" aria-label={t("messages.mailboxes", "Message folders")}>
      {[
        ["inbox", Inbox, t("messages.inbox", "Inbox"), unread],
        ["unread", MailOpen, t("messages.unread", "Unread"), unread],
        ["requests", MessageCircle, t("messages.requests", "Requests"), incomingCount],
      ].map(([key, Icon, text, count]) => (
        <button key={key} type="button" onClick={() => selectFolder(key)} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold ${folder === key ? "bg-[#80D4C4]/14 text-white" : "text-[#BCC7D2] hover:bg-white/[.05]"}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />{text}<span className="ml-auto text-xs text-[#80D4C4]">{count || ""}</span>
        </button>
      ))}
      <div className="mt-3 border-t border-white/[.08] px-3 pt-3"><MessagePushControl compact /></div>
      <Link href={local("/privacy-settings")} className="mt-2 flex min-h-11 items-center px-3 text-sm font-semibold text-[#80D4C4]">{copy.settings} →</Link>
    </nav>
  );

  const list = (
    <>
      <div className="border-b border-[#2B3949] px-4 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#80D4C4]">{folder === "unread" ? t("messages.unread", "Unread") : t("messages.inbox", "Inbox")}</p>
        <p className="mt-0.5 text-xs text-[#BCC7D2]">{visible.length} {t("messages.conversations", "conversations")}</p>
      </div>
      <div className="overflow-y-auto lg:max-h-[calc(100vh-15rem)]">
        {visible.map(thread => {
          const count = Number(thread.unread_count || 0);
          return (
            <button key={thread.user_id} type="button" onClick={() => void open(thread)} className={`w-full border-b border-white/[.055] px-4 py-4 text-left ${count ? "bg-fuchsia-200/[.08]" : "hover:bg-white/[.045]"}`}>
              <span className="flex gap-2">
                <i className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${count ? "bg-fuchsia-300" : "bg-transparent"}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2"><strong className={`truncate text-sm ${count ? "text-white" : "font-medium text-[#BCC7D2]"}`}>{name(thread, t("community.member", "Member"))}</strong><time className="text-[10px] text-[#8b99a7]">{when(thread.last_message_at)}</time></span>
                  <span className="mt-1 block truncate text-xs text-[#8b99a7]">{snippet(thread.last_message_body, t("messages.noMessagesYet", "No messages yet"))}</span>
                </span>
                {count > 0 && <b className="rounded-full bg-fuchsia-300 px-1.5 py-0.5 text-[10px] text-black">{count}</b>}
              </span>
            </button>
          );
        })}
        {!visible.length && <div className="px-5 py-14 text-center"><Inbox className="mx-auto h-8 w-8 text-[#80D4C4]/70" aria-hidden="true" /><p className="mt-3 text-sm font-semibold">{folder === "unread" ? t("messages.allCaughtUp", "You are all caught up") : t("messages.inboxQuiet", "Your inbox is quiet")}</p></div>}
      </div>
      <div className="border-t border-[#2B3949] p-3">
        <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#B9AAF0]">{t("messages.newConversation", "New conversation")}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {newcomers.map(person => <button key={person.user_id} type="button" onClick={() => void open(person)} className="max-w-full rounded-lg border border-white/[.1] px-2.5 py-2 text-xs"><MessageSquarePlus className="mr-1 inline h-3.5 w-3.5 text-[#80D4C4]" aria-hidden="true" />{person.is_admin && <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[#80D4C4]" aria-hidden="true" />}{name(person, t("community.member", "Member"))}</button>)}
        </div>
      </div>
    </>
  );

  const detail = contact ? (
    <section className="flex h-dvh min-h-0 min-w-0 flex-col overflow-hidden bg-[#1a1d2c] lg:h-full">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#2B3949] px-3 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={back} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[#80D4C4]" aria-label={t("messages.backToInbox", "Back to inbox")}><ChevronLeft className="h-6 w-6" /></button>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#B9AAF0]/18"><MessageCircle className="h-5 w-5 text-[#d8ceff]" aria-hidden="true" /></span>
          <div className="min-w-0"><Link href={local(`/favorites?member=${encodeURIComponent(target)}`)} className="block truncate text-lg font-semibold hover:text-cyan-200">{name(contact, t("community.member", "Member"))}</Link><p className="text-xs text-[#BCC7D2]">{t("messages.privateConversation", "Private conversation")}</p></div>
        </div>
        <button type="button" disabled={busy} onClick={() => void block()} className="rounded-lg px-2 py-2 text-xs font-semibold text-[#FDA4AF]">{t("messages.block", "Block")}</button>
      </header>
      <MessageHistory key={target} messages={messages} userId={id} label={t("messages.privateConversation", "Private conversation")} />
      {!approved && <div className="shrink-0 border-t border-fuchsia-200/15 bg-fuchsia-200/[0.06] px-4 py-4 text-sm leading-6 text-slate-200">
        <p>{pendingIncoming ? requestCopy.incoming : pendingOutgoing ? requestCopy.pending : declined ? requestCopy.closed : requestCopy.intro}</p>
        {pendingIncoming && requestActions(target)}
      </div>}
      {canCompose && <form onSubmit={send} className="shrink-0 border-t border-[#2B3949] p-3">
        <textarea value={body} onChange={event => setBody(event.target.value)} maxLength={2000} rows={2} placeholder={t("messages.replyPlaceholder", "Reply privately…")} aria-label={t("messages.replyPlaceholder", "Reply privately…")} className="w-full rounded-xl border border-[#3B5060] bg-[#0B1220] p-3 text-base placeholder:text-[#8794a1] focus-visible:outline-2 focus-visible:outline-cyan-200" />
        <div className="mt-2 flex items-center justify-between gap-3"><span className="text-[11px] text-[#8794a1]">{t("messages.noReadReceipts", "Private · no read receipts")}</span><button disabled={busy || !body.trim()} className={mint}>{busy ? t("messages.sending", "Sending…") : approved ? t("messages.send", "Reply") : requestCopy.send}</button></div>
      </form>}
    </section>
  ) : (
    <section className="grid min-h-[420px] place-items-center bg-[#1a1d2c] p-6 text-center"><div><Users className="mx-auto h-8 w-8 text-[#d8ceff]" aria-hidden="true" /><h2 className="mt-4 text-xl font-semibold">{targetLoading ? copy.loading : target ? copy.profileUnavailable : t("messages.chooseConversation", "Choose a conversation")}</h2></div></section>
  );

  if (!id && !isLoading) return <main className="min-h-screen bg-[#131626] p-5 text-[#BCC7D2]">{t("messages.signInToView", "Sign in to view messages.")} <Link href={local("/?join=true")} className="font-semibold text-[#80D4C4]">{t("auth.signIn", "Sign in")}</Link></main>;
  if (!eligible) return <main className="min-h-screen bg-[#131626] p-5 text-[#BCC7D2]">{failed ? copy.unavailable : state ? copy.staged : copy.loading}</main>;

  return (
    <main className="min-h-screen bg-[#131626] text-[#F5F1E8] lg:px-6 lg:py-7">
      <div className="mx-auto max-w-6xl">
        <header className="hidden border-b border-white/[.09] pb-5 lg:mb-5 lg:block"><p className="text-xs font-semibold uppercase tracking-[.18em] text-[#80D4C4]">Queer Atlas</p><h1 className="mt-2 text-3xl font-semibold">{t("messages.privateTitle", "Private messages")}</h1></header>
        <div className="lg:hidden">
          {mobile === "detail" ? detail : <>
            <header className="flex min-h-16 items-center gap-3 border-b border-[#2B3949] bg-[#101925] px-3"><button type="button" onClick={() => setDrawer(true)} className="grid h-11 w-11 place-items-center text-[#80D4C4]" aria-label={t("messages.openFolders", "Open message folders")}><Menu className="h-6 w-6" /></button><div><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#80D4C4]">Queer Atlas</p><h1 className="text-lg font-semibold">{mobile === "requests" ? t("messages.requests", "Requests") : folder === "unread" ? t("messages.unread", "Unread") : t("messages.privateTitle", "Messages")}</h1></div></header>
            <div className="min-h-[calc(100dvh-4rem)] bg-[#101925]">{mobile === "requests" ? requestInbox : list}</div>
          </>}
          {drawer && <div className="fixed inset-0 z-50 bg-black/55" onClick={() => setDrawer(false)}><aside onClick={event => event.stopPropagation()} className="h-full w-[min(82vw,20rem)] bg-[#101925] shadow-2xl"><div className="flex items-center justify-between border-b border-[#2B3949] px-4 py-4"><strong>{t("messages.mailboxes", "Mailboxes")}</strong><button type="button" onClick={() => setDrawer(false)} className="p-2" aria-label={t("messages.closeMenu", "Close menu")}><X /></button></div>{folders}</aside></div>}
        </div>
        <div className="hidden overflow-hidden rounded-[24px] border border-[#2B3949] bg-[#111a27] shadow-[0_24px_70px_rgba(0,0,0,.28)] lg:grid lg:h-[calc(100dvh-9rem)] lg:grid-rows-[minmax(0,1fr)] lg:grid-cols-[13rem_22rem_minmax(0,1fr)]">
          <aside className="min-h-0 overflow-y-auto border-r border-[#2B3949] bg-[#101925]"><div className="border-b border-[#2B3949] px-4 py-4 text-xs font-semibold uppercase tracking-[.16em] text-[#80D4C4]">{t("messages.mailboxes", "Mailboxes")}</div>{folders}</aside>
          <aside className="min-h-0 overflow-y-auto border-r border-[#2B3949] bg-[#101925]">{folder === "requests" ? requestInbox : list}</aside>
          {folder === "requests" ? <section className="grid min-h-[540px] place-items-center bg-[#1a1d2c] p-6 text-center text-[#BCC7D2]">{requestCopy.incoming}</section> : detail}
        </div>
        {failed && <p role="alert" className="mt-4 text-sm text-[#F2B38B]">{copy.unavailable}<button type="button" className="ml-3 min-h-11 underline" onClick={() => void refresh()}>{copy.refresh}</button></p>}
        <p role="status" aria-live="polite" className="mt-3 text-sm text-cyan-100">{notice}</p>
      </div>
    </main>
  );
}
