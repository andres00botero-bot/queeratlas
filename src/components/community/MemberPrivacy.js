"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LockKeyhole, ArrowUpRight } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { useAuth } from "@/lib/auth";
import { memberPrivacyCopy } from "@/lib/memberPrivacyCopy";
import { PRIVACY_CHANGED, privacyCall, privacyChanged } from "@/lib/memberPrivacy";

const panel = "rounded-[22px] border border-[#2B3949] bg-[#141E2C] p-4 sm:p-6";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#80D4C4] px-4 py-3 text-sm font-semibold text-[#0B1220] transition-colors hover:bg-[#A4E6D8] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#80D4C4]";
const secondary = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#B9AAF0]/35 px-4 py-2 text-sm font-semibold text-[#B9AAF0] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#80D4C4]";

export function usePrivacyState(enabled = true) {
  const { user } = useAuth();
  const [state, setState] = useState(null);
  const [error, setError] = useState(false);
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    if (!enabled || !user?.id) { setState(null); return; }
    try {
      const data = await privacyCall("state");
      if (request === sequence.current) { setState(data); setError(false); }
    } catch { if (request === sequence.current) { setState(null); setError(true); } }
  }, [user?.id, enabled]);
  useEffect(() => {
    const run = () => { if (document.visibilityState === "visible") void refresh(); };
    queueMicrotask(() => void refresh());
    const timer = setInterval(run, 60_000);
    window.addEventListener("focus", run);
    window.addEventListener(PRIVACY_CHANGED, run);
    const clear = () => { sequence.current++; setState(null); };
    window.addEventListener("offline", clear);
    return () => { clear(); clearInterval(timer); window.removeEventListener("focus", run); window.removeEventListener(PRIVACY_CHANGED, run); window.removeEventListener("offline", clear); };
  }, [refresh]);
  return { state: state?.profile?.user_id === user?.id ? state : null, error, refresh };
}

export function PrivacyHelp({ copy }) {
  return <details className={panel}>
    <summary className="min-h-11 cursor-pointer text-sm font-semibold leading-6 text-[#67D4F1]">{copy.extra}</summary>
    <p className="mt-3 text-sm leading-6 text-[#BCC7D2]">{copy.extraIntro}</p>
    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#BCC7D2]">{copy.tips.map(tip => <li key={tip}>{tip}</li>)}</ul>
    <Link href="/qari" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#67D4F1]">{copy.country}<ArrowUpRight size={16} /></Link>
    <p className="text-xs leading-5 text-[#BCC7D2]">{copy.countryHelp}</p>
  </details>;
}

export function MemberPrivacySummary() {
  const { locale } = useLocale();
  const { user } = useAuth();
  const copy = memberPrivacyCopy(locale);
  const { state, error } = usePrivacyState();
  if (!user) return null;
  return <Link href={toLocalePath("/privacy-settings", locale)} className="mb-4 flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-[#B9AAF0]/25 bg-[#141E2C] px-4 py-3 text-[#F5F1E8] focus-visible:outline-2 focus-visible:outline-[#80D4C4]">
    <span className="flex items-center gap-3"><LockKeyhole size={20} className="shrink-0 text-[#B9AAF0]" aria-hidden="true" /><span><span className="block text-sm font-semibold">{copy.eyebrow}</span><span role="status" className="mt-1 block text-xs text-[#BCC7D2]">{state ? (state.profile_complete ? copy.alias : copy.joinHelp) : error ? copy.statusUnknown : copy.loading}</span></span></span><ArrowUpRight size={16} className="shrink-0 text-[#80D4C4]" aria-hidden="true" />
  </Link>;
}

export function ContactControls({ state, refresh, copy }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const act = async (name,args) => { setBusy(true); setError(false); try { await privacyCall(name,args); privacyChanged(); await refresh(); } catch { setError(true); } finally { setBusy(false); } };
  return <div className={panel}><h2 className="text-lg font-semibold">{copy.requests}</h2>
    {!(state.contacts || []).length && <p className="mt-3 text-sm text-[#BCC7D2]">{copy.empty}</p>}
    {(state.contacts || []).map(c => <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B3949] py-3"><div><p className="text-sm font-semibold">{c.alias || copy.noAlias}</p><p className="mt-1 text-xs text-[#BCC7D2]">{c.state === "accepted" ? copy.accepted : c.incoming ? copy.incoming : copy.pending}</p></div><div className="flex flex-wrap gap-2">
      {c.state === "pending" && c.incoming && <button disabled={busy} className={primary} onClick={() => act("contact",{target:c.user_id,action:"accept"})}>{copy.accept}</button>}
      <button disabled={busy} className={secondary} onClick={() => act("contact",{target:c.user_id,action:c.state === "pending" && c.incoming ? "decline" : "revoke"})}>{c.state === "pending" && c.incoming ? copy.decline : copy.revoke}</button>
      {c.state === "accepted" && <Link className={secondary} href={`/favorites?member=${encodeURIComponent(c.user_id)}`}>{copy.open}</Link>}
      <button disabled={busy} className={`${secondary} text-[#FDA4AF]`} onClick={() => act("block",{target:c.user_id,blocked:true})}>{copy.block}</button></div></div>)}
    {(state.blocks || []).length > 0 && <details className="mt-4"><summary className="min-h-11 cursor-pointer text-sm text-[#B9AAF0]">{copy.blocked} ({state.blocks.length})</summary><p className="text-xs leading-5 text-[#BCC7D2]">{copy.blockedHelp}</p>{state.blocks.map((id,i) => <div key={id} className="mt-2 flex items-center justify-between gap-2 text-sm"><span>{copy.blocked} · {i+1}</span><button disabled={busy} className={secondary} onClick={() => act("block",{target:id,blocked:false})}>{copy.unblock}</button></div>)}</details>}
    {error && <p role="alert" className="mt-3 text-sm text-[#F2B38B]">{copy.error}</p>}
  </div>;
}


export { default } from "@/components/community/MemberProfileSettings";
export { PrivateMemberDirectory, PrivateMemberProfile } from "@/components/community/MemberSocial";
