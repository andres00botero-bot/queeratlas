"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, MapPin, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ContactControls, usePrivacyState } from "@/components/community/MemberPrivacy";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { privacyCall, privacyChanged, privateAvatar } from "@/lib/memberPrivacy";
import { memberSocialCopy } from "@/lib/memberSocialCopy";
import { memberPrivacyCopy } from "@/lib/memberPrivacyCopy";
import { supabase } from "@/lib/supabase";
import { normalizeInterests, normalizeSocialProfile, socialProfileComplete, socialProfilePreview } from "@/lib/memberSocialProfile";

const fieldClass = "mt-2 min-h-12 w-full rounded-2xl border border-white/20 bg-[#111522] px-4 py-3 text-base text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 disabled:opacity-50";
const buttonClass = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-cyan-200 px-6 py-3 text-sm font-semibold text-[#111724] transition-colors hover:bg-cyan-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200";

function VisibilityChoice({ name, checked, onChange, disabled, copy }) {
  return (
    <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.025] px-3 py-2 text-sm text-slate-300">
      <span className="flex items-center gap-2">
        {checked ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
        {checked ? copy.visibility : copy.hidden}
      </span>
      <input type="checkbox" aria-label={`${copy.show} · ${name}`} checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={disabled} className="h-5 w-5 shrink-0 accent-cyan-200" />
    </label>
  );
}

export default function MemberProfileSettings(props) {
  const { user } = useAuth();
  return <ProfileSettings key={user?.id || "preview"} {...props} />;
}

function ProfileSettings({ previewState = null, footer = null }) {
  const { locale } = useLocale();
  const c = memberSocialCopy(locale);
  const accountCopy = memberPrivacyCopy(locale);
  const { user, memberProfile, signOut, isLoading } = useAuth();
  const router = useRouter();
  const privacy = usePrivacyState(!previewState);
  const state = previewState || privacy.state;
  const [draft, setDraft] = useState(normalizeSocialProfile());
  const [interestText, setInterestText] = useState("");
  const [adult, setAdult] = useState(false);
  const [rules, setRules] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(false);
  const [photo, setPhoto] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const dirty = useRef(false);
  const initializedFor = useRef(null);
  const mounted = useRef(true);
  const profile = state?.profile;
  const complete = state?.profile_complete === true;
  const pendingDeletion = Boolean(profile?.deletion_requested_at);
  const onboarding = !complete;
  const returning = onboarding && Boolean(profile?.joined_at || memberProfile?.about || memberProfile?.homeCity);
  const needsConsent = !profile?.adult_confirmed_at || Number(profile?.rules_version || 0) < 1;
  const local = (path) => toLocalePath(path, locale);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const identity = profile ? JSON.stringify([profile.user_id, profile.social_version || 0,
      memberProfile?.updatedAt, memberProfile?.displayName, memberProfile?.about,
      memberProfile?.homeCity, memberProfile?.pronouns, memberProfile?.vibe]) : "";
    if (!profile || dirty.current || initializedFor.current === identity) return;
    initializedFor.current = identity;
    const next = normalizeSocialProfile(profile);
    if (Number(profile.social_version || 0) < 2) {
      next.alias ||= String(memberProfile?.displayName || "").slice(0, 40);
      next.bio ||= String(memberProfile?.about || "").slice(0, 500);
      next.discovery_city ||= memberProfile?.homeCity || "";
      next.shared_pronouns ||= memberProfile?.pronouns || "";
      if (!next.interests.length) next.interests = normalizeInterests(memberProfile?.vibe || []);
    }
    if (!profile.joined_at && !profile.alias) {
      next.share_city = true;
      next.share_pronouns = true;
    }
    setDraft(next);
    setInterestText(next.interests.join(", "));
  }, [profile, memberProfile]);

  useEffect(() => {
    let active = true;
    const path = memberProfile?.avatarPath || profile?.avatar_path;
    if (!path) {
      queueMicrotask(() => { if (active) setPhoto(""); });
      return () => { active = false; };
    }
    privateAvatar(path).then((url) => { if (active) setPhoto(url); }).catch(() => { if (active) setPhoto(""); });
    return () => { active = false; };
  }, [memberProfile?.avatarPath, profile?.avatar_path]);

  function change(key, value) {
    dirty.current = true;
    setSaved(false);
    setNotice("");
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function saveForCurrentAccount(name, args) {
    const { data } = await supabase.auth.getSession();
    if (!mounted.current || !user?.id || data.session?.user?.id !== user.id) {
      throw new Error("profile_account_changed");
    }
    return privacyCall(name, args);
  }

  async function save(event) {
    event.preventDefault();
    if (busy || pendingDeletion || previewState) return;
    const settings = normalizeSocialProfile({ ...draft, interests: normalizeInterests(interestText) });
    if (!socialProfileComplete(settings)) { setNotice(c.invalid); return; }
    if (needsConsent && (!adult || !rules)) { setNotice(c.consent); return; }
    if (user && !user.email_confirmed_at) { setNotice(c.confirmEmail); return; }
    setBusy(true);
    setSaved(false);
    setNotice("");
    try {
      let result = await saveForCurrentAccount("save", { settings });
      if (onboarding) {
        result = await saveForCurrentAccount("join", { adult_confirmed: needsConsent ? adult : true, rules_accepted: needsConsent ? rules : true });
      }
      if (!mounted.current) return;
      if (!result?.profile_complete) throw new Error("profile_incomplete");
      dirty.current = false;
      initializedFor.current = null;
      privacyChanged();
      await privacy.refresh();
      setDraft(settings);
      setInterestText(settings.interests.join(", "));
      setSaved(true);
      setNotice(c.saved);
      if (new URLSearchParams(window.location.search).get("onboarding") === "1") router.replace(local("/favorites"));
    } catch { if (mounted.current) setNotice(c.error); }
    finally { if (mounted.current) setBusy(false); }
  }

  async function removeAccount() {
    if (!deleteConfirm || busy || previewState) return;
    setBusy(true);
    setNotice("");
    setSaved(false);
    try {
      const { data } = await supabase.auth.getSession();
      if (!mounted.current || data.session?.user?.id !== user?.id) throw new Error("profile_account_changed");
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${data?.session?.access_token || ""}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ confirmation: "DELETE" }),
      });
      const result = await response.json();
      if (!mounted.current) return;
      if (!response.ok) {
        setNotice(result.error === "recent_login_required" ? accountCopy.deleteReauth : result.hidden ? accountCopy.deletePending : accountCopy.error);
        await privacy.refresh();
        return;
      }
      await signOut();
      router.replace(local("/"));
    } catch { if (mounted.current) setNotice(accountCopy.error); }
    finally { if (mounted.current) setBusy(false); }
  }

  if (isLoading && !previewState) {
    return <p role="status" className="py-8 text-slate-200">{c.loading}</p>;
  }
  if (!user && !previewState) {
    return <section className="rounded-3xl border border-white/10 bg-[#211b30] p-6"><h1 className="qa-display text-3xl font-semibold text-white">{c.title}</h1><Link href={`${local("/")}?join=true`} className={`${buttonClass} mt-5`}>{c.signIn}</Link></section>;
  }
  if (!state) {
    return <section className="rounded-3xl border border-white/10 bg-[#211b30] p-6 text-slate-200" role="status"><p>{privacy.error ? c.unavailable : c.loading}</p>{privacy.error && <div className="mt-4 flex flex-wrap gap-3"><button className={buttonClass} onClick={() => void privacy.refresh()}>{c.retry}</button><button className="min-h-12 px-4 text-sm underline" onClick={async () => { await signOut(); router.replace(local("/")); }}>{c.signOut}</button></div>}</section>;
  }
  const preview = socialProfilePreview({ ...draft, interests: normalizeInterests(interestText) });
  const disabled = busy || pendingDeletion || Boolean(previewState);
  const visible = [draft.share_bio, draft.share_pronouns, draft.share_interests, draft.share_city].some(Boolean);

  return (
    <section className="text-white" aria-labelledby="member-profile-title">
      <header className="mb-8 max-w-3xl">
        <p className="text-sm font-medium text-cyan-200">{c.eyebrow}</p>
        <h1 id="member-profile-title" className="qa-display mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{returning ? c.returnTitle : onboarding ? c.title : c.editTitle}</h1>
        <p className="mt-4 text-base leading-7 text-slate-300">{onboarding ? c.intro : c.editIntro}</p>
        {returning && <p className="mt-4 rounded-2xl border border-fuchsia-200/20 bg-fuchsia-200/5 p-4 text-sm leading-6 text-fuchsia-100">{c.migration}</p>}
        {pendingDeletion && <p role="status" className="mt-4 text-sm text-amber-200">{c.pending}</p>}
      </header>
      <form onSubmit={save} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <fieldset disabled={disabled} className="min-w-0 space-y-6 rounded-3xl border border-white/10 bg-[#211b30]/80 p-5 sm:p-7">
          <legend className="sr-only">{c.editTitle}</legend>
          <p className="text-sm leading-6 text-slate-300">{c.requiredExplanation}</p>
          <div>
            <label htmlFor="atlas-profile-alias" className="text-sm font-semibold">{c.alias} <span className="text-cyan-200">*</span></label>
            <input id="atlas-profile-alias" name="alias" required minLength={2} maxLength={40} autoComplete="nickname" value={draft.alias} onChange={(event) => change("alias", event.target.value)} className={fieldClass} aria-describedby="atlas-profile-alias-help" />
            <p id="atlas-profile-alias-help" className="mt-2 text-xs leading-5 text-slate-400">{c.aliasHelp}</p>
          </div>
          <div>
            <label htmlFor="atlas-profile-bio" className="text-sm font-semibold">{c.bio} <span className="text-cyan-200">*</span></label>
            <textarea id="atlas-profile-bio" name="bio" required maxLength={500} rows={5} value={draft.bio} placeholder={c.bioPlaceholder} onChange={(event) => change("bio", event.target.value)} className={`${fieldClass} resize-y`} />
            <VisibilityChoice name={c.bio} checked={draft.share_bio} onChange={(value) => change("share_bio", value)} disabled={disabled} copy={c} />
          </div>
          <div>
            <label htmlFor="atlas-profile-pronouns" className="text-sm font-semibold">{c.pronouns} <span className="text-cyan-200">*</span></label>
            <input id="atlas-profile-pronouns" name="pronouns" required maxLength={40} list="atlas-pronoun-options" value={draft.shared_pronouns} onChange={(event) => change("shared_pronouns", event.target.value)} className={fieldClass} aria-describedby="atlas-profile-pronouns-help" />
            <datalist id="atlas-pronoun-options"><option value="she/her" /><option value="he/him" /><option value="they/them" /><option value={c.prefer} /></datalist>
            <p id="atlas-profile-pronouns-help" className="mt-2 text-xs leading-5 text-slate-400">{c.pronounsHelp}</p>
            <VisibilityChoice name={c.pronouns} checked={draft.share_pronouns} onChange={(value) => change("share_pronouns", value)} disabled={disabled} copy={c} />
          </div>
          <div>
            <label htmlFor="atlas-profile-interests" className="text-sm font-semibold">{c.interests} <span className="text-cyan-200">*</span></label>
            <input id="atlas-profile-interests" name="interests" required maxLength={400} value={interestText} placeholder={c.interestPlaceholder} onChange={(event) => { setInterestText(event.target.value); change("interests", normalizeInterests(event.target.value)); }} className={fieldClass} aria-describedby="atlas-profile-interests-help" />
            <p id="atlas-profile-interests-help" className="mt-2 text-xs leading-5 text-slate-400">{c.interestsHelp}</p>
            <VisibilityChoice name={c.interests} checked={draft.share_interests} onChange={(value) => change("share_interests", value)} disabled={disabled} copy={c} />
          </div>
          <div>
            <label htmlFor="atlas-profile-city" className="text-sm font-semibold">{c.city} <span className="text-cyan-200">*</span></label>
            <input id="atlas-profile-city" name="city" required maxLength={80} autoComplete="address-level2" value={draft.discovery_city} onChange={(event) => change("discovery_city", event.target.value)} className={fieldClass} aria-describedby="atlas-profile-city-help" />
            <p id="atlas-profile-city-help" className="mt-2 text-xs leading-5 text-slate-400">{c.cityHelp}</p>
            <VisibilityChoice name={c.city} checked={draft.share_city} onChange={(value) => change("share_city", value)} disabled={disabled} copy={c} />
          </div>
          <div className="border-t border-white/10 pt-5">
            <p className="text-sm font-semibold">{c.email}</p>
            <p className="mt-2 text-xs leading-5 text-slate-400">{c.emailHelp}</p>
            <VisibilityChoice name={c.email} checked={draft.share_email} onChange={(value) => change("share_email", value)} disabled={disabled} copy={c} />
          </div>
          {needsConsent && <div className="space-y-3 border-t border-white/10 pt-5">
            <label className="flex min-h-11 items-start gap-3 text-sm leading-6"><input type="checkbox" required checked={adult} onChange={(event) => setAdult(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-cyan-200" />{c.adult}</label>
            <label className="flex min-h-11 items-start gap-3 text-sm leading-6"><input type="checkbox" required checked={rules} onChange={(event) => setRules(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-cyan-200" />{c.rules}</label>
            <Link href={local("/community-policy")} target="_blank" className="inline-flex min-h-11 items-center text-sm text-fuchsia-200 underline underline-offset-4">{c.rulesLink}</Link>
          </div>}
          <button type="submit" disabled={disabled} className={`${buttonClass} w-full`}>{busy ? c.saving : onboarding ? c.finish : c.save}{!busy && <ArrowRight size={17} aria-hidden="true" />}</button>
          <p role="status" aria-live="polite" className={`text-sm leading-6 ${saved ? "text-cyan-200" : "text-amber-200"}`}>{notice}</p>
        </fieldset>
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-6" aria-label={c.preview}>
          <div className="overflow-hidden rounded-3xl border border-fuchsia-200/20 bg-[#191c2e]">
            <div className="h-20 bg-[radial-gradient(ellipse_at_25%_30%,rgba(103,232,249,.4),transparent_60%),linear-gradient(125deg,#302043,#542649)]" />
            <div className="px-6 pb-6">
              <div className="-mt-10 flex h-20 w-20 items-center justify-center overflow-hidden rounded-3xl border-4 border-[#191c2e] bg-[#2c334a] text-2xl font-semibold text-cyan-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {photo ? <img src={photo} alt={c.avatar} className="h-full w-full object-cover" onError={() => setPhoto("")} /> : <UserRound size={32} aria-hidden="true" />}
              </div>
              <p className="mt-4 text-xs font-medium text-cyan-200">{c.preview}</p>
              <h2 className="qa-display mt-2 break-words text-3xl font-semibold tracking-tight">{preview.alias || c.aliasPlaceholder}</h2>
              {preview.shared_pronouns && <p className="mt-2 text-sm text-fuchsia-200">{preview.shared_pronouns}</p>}
              {preview.discovery_city && <p className="mt-3 flex items-center gap-2 text-sm text-slate-300"><MapPin size={15} aria-hidden="true" />{preview.discovery_city}</p>}
              {preview.bio && <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">{preview.bio}</p>}
              {preview.interests.length > 0 && <ul className="mt-5 flex flex-wrap gap-2" aria-label={c.interests}>{preview.interests.map((interest) => <li key={interest} className="max-w-full break-words rounded-full border border-cyan-200/20 bg-cyan-200/5 px-3 py-1.5 text-xs text-cyan-100">{interest}</li>)}</ul>}
              {preview.share_email && <p className="mt-5 break-all text-sm text-fuchsia-200">{user?.email || c.emailShared}</p>}
              {!visible && <p className="mt-5 text-sm leading-6 text-slate-400">{c.privateFields}</p>}
            </div>
          </div>
          <p className="px-1 text-xs leading-5 text-slate-400">{c.previewHelp}</p>
          <section className="rounded-3xl border border-white/10 bg-white/[0.025] p-5">
            <h2 className="text-sm font-semibold">{c.avatar}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">{c.avatarHelp}</p>
            {complete ? <Link href={local("/favorites")} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-cyan-200 hover:underline">{c.editPhoto}<ArrowRight size={16} aria-hidden="true" /></Link> : <p className="mt-3 text-xs leading-5 text-slate-400">{c.photoAfter}</p>}
          </section>
          <p className="flex items-start gap-2 px-1 text-xs leading-5 text-slate-400"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-cyan-200" aria-hidden="true" />{c.changeLater}</p>
          {saved && <Link href={local("/community?section=discovery")} className={`${buttonClass} w-full`}>{c.people}<ArrowRight size={17} aria-hidden="true" /></Link>}
          {onboarding && <button type="button" className="min-h-11 px-2 text-sm text-slate-400 underline underline-offset-4 hover:text-white" onClick={async () => { await signOut(); router.replace(local("/")); }}>{c.signOut}</button>}
        </aside>
      </form>
      {!previewState && <div className="mt-8"><ContactControls state={state} refresh={privacy.refresh} copy={accountCopy} /></div>}
      <details className="mt-6 rounded-3xl border border-white/10 bg-[#211b30]/70 p-5 sm:p-7">
        <summary className="min-h-11 cursor-pointer text-sm font-semibold text-rose-200">{accountCopy.deleteTitle}</summary>
        <p className="mt-3 text-sm leading-6 text-slate-300">{accountCopy.deleteHelp}</p>
        <Link href={local("/privacy")} className="mt-2 inline-flex min-h-11 items-center text-sm text-cyan-200 underline underline-offset-4">{accountCopy.eyebrow}</Link>
        {!deleteOpen ? (
          <button type="button" disabled={disabled} onClick={() => setDeleteOpen(true)} className="mt-3 block min-h-11 text-sm font-semibold text-rose-200 underline underline-offset-4 disabled:opacity-50">{accountCopy.deleteTitle}</button>
        ) : (
          <div className="mt-4">
            <label className="flex min-h-11 items-start gap-3 text-sm leading-6"><input type="checkbox" checked={deleteConfirm} onChange={(event) => setDeleteConfirm(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-rose-200" />{accountCopy.deleteConfirm}</label>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" disabled={!deleteConfirm || disabled} onClick={() => void removeAccount()} className="min-h-12 rounded-full bg-rose-200 px-5 py-3 text-sm font-semibold text-[#211b33] disabled:opacity-50">{accountCopy.delete}</button>
              <button type="button" disabled={busy} onClick={() => { setDeleteOpen(false); setDeleteConfirm(false); }} className="min-h-12 rounded-full border border-white/20 px-5 py-3 text-sm text-slate-200">{accountCopy.cancel}</button>
            </div>
          </div>
        )}
        {notice === accountCopy.deleteReauth && <button type="button" className={`${buttonClass} mt-4`} onClick={async () => { await signOut(); localStorage.setItem("qa_post_login_target", "/privacy-settings"); router.push(`${local("/")}?join=true`); }}>{accountCopy.reauthenticate}</button>}
      </details>
      {footer && <div className="mt-8">{footer}</div>}
    </section>
  );
}
