"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { PRIVACY_CHANGED, privacyCall } from "@/lib/memberPrivacy";
import { memberSocialCopy } from "@/lib/memberSocialCopy";

export default function ProfileSetupReminder() {
  const { user, isLoading, signOut, isPasswordRecovery } = useAuth();
  const { locale } = useLocale();
  const c = memberSocialCopy(locale);
  const pathname = usePathname();
  const router = useRouter();
  const dialog = useRef(null);
  const generation = useRef(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const userId = user?.id || "";
  const route = pathname.replace(/^\/(en|es|fr|de|pt)(?=\/|$)/, "") || "/";
  const exempt = isPasswordRecovery || route === "/privacy-settings" || route.startsWith("/admin")
    || route.startsWith("/auth") || route.startsWith("/account") || route === "/community-policy"
    || route === "/privacy" || route === "/terms";
  const currentResult = result?.userId === userId ? result : null;
  const locked = Boolean(userId && !isLoading && !exempt && (currentResult || error) && !currentResult?.complete && !currentResult?.deleting);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const request = ++generation.current;
    setError(false);
    try {
      const state = await privacyCall("state");
      if (request !== generation.current) return;
      setResult({ userId, complete: state?.profile_complete === true, deleting: Boolean(state?.profile?.deletion_requested_at) });
    } catch {
      if (request === generation.current) setError(true);
    }
  }, [userId]);

  useEffect(() => {
    if (isLoading || !userId || exempt) return;
    let active = true;
    queueMicrotask(() => { if (active) void refresh(); });
    window.addEventListener(PRIVACY_CHANGED, refresh);
    return () => {
      active = false;
      window.removeEventListener(PRIVACY_CHANGED, refresh);
    };
  }, [isLoading, userId, exempt, refresh]);

  useEffect(() => {
    if (locked && currentResult && !error) {
      router.replace(toLocalePath("/privacy-settings?onboarding=1", locale));
    }
  }, [locked, currentResult, error, router, locale]);

  useEffect(() => {
    if (locked && dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!locked && dialog.current?.open) dialog.current.close();
  }, [locked]);

  if (!locked) return null;
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => event.preventDefault()}
      aria-labelledby="profile-setup-gate-title"
      aria-describedby="profile-setup-gate-description"
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-cyan-200/20 bg-[#211b30] p-6 text-white shadow-2xl backdrop:bg-[#0d0e18]/95 sm:p-8"
    >
      <UserRound size={28} className="text-cyan-200" aria-hidden="true" />
      <h2 id="profile-setup-gate-title" className="qa-display mt-5 text-2xl font-semibold">{c.gateTitle}</h2>
      <p id="profile-setup-gate-description" role="status" className="mt-3 text-sm leading-6 text-slate-300">{error ? c.gateError : c.gateText}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {error && <button type="button" onClick={() => void refresh()} className="min-h-12 rounded-full bg-cyan-200 px-5 py-3 text-sm font-semibold text-[#111724] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200">{c.retry}</button>}
        <button type="button" onClick={async () => { await signOut(); router.replace(toLocalePath("/", locale)); }} className="min-h-12 rounded-full border border-white/20 px-5 py-3 text-sm text-slate-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200">{c.signOut}</button>
      </div>
    </dialog>
  );
}
