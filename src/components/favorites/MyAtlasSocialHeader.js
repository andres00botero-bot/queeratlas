"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eye, MapPin, Pencil, Users, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { usePrivacyState } from "@/components/community/MemberPrivacy";
import { PrivateMemberProfile } from "@/components/community/MemberSocial";
import { toLocalePath } from "@/lib/i18n/localeRouting";

const labels = {
  en: ["My Atlas profile", "Edit profile", "View as a member", "People", "Your profile is visible to signed-in members by alias.", "Your friends", "Find people", "No friends yet. Explore People and send a request.", "Profile settings", "Friends", "Close", "Loading your profile…", "Could not load your profile.", "Try again", "This section is your private Atlas."],
  es: ["Mi perfil Atlas", "Editar perfil", "Ver como miembro", "Personas", "Tu perfil es visible para miembros con sesión iniciada mediante tu alias.", "Tus amistades", "Buscar personas", "Aún no tienes amistades. Explora Personas y envía una solicitud.", "Ajustes del perfil", "Amistades", "Cerrar", "Cargando tu perfil…", "No se pudo cargar tu perfil.", "Reintentar", "Esta sección es tu Atlas privado."],
  fr: ["Mon profil Atlas", "Modifier le profil", "Voir comme membre", "Membres", "Votre profil est visible par alias aux membres connectés.", "Vos amis", "Trouver des membres", "Aucun ami pour le moment. Explorez les membres et envoyez une demande.", "Réglages du profil", "Amis", "Fermer", "Chargement du profil…", "Impossible de charger votre profil.", "Réessayer", "Cette section est votre Atlas privé."],
  de: ["Mein Atlas-Profil", "Profil bearbeiten", "Mitgliederansicht", "Mitglieder", "Dein Profil ist unter deinem Alias für angemeldete Mitglieder sichtbar.", "Deine Freunde", "Mitglieder finden", "Noch keine Freunde. Entdecke Mitglieder und sende eine Anfrage.", "Profileinstellungen", "Freunde", "Schließen", "Profil wird geladen…", "Dein Profil konnte nicht geladen werden.", "Erneut versuchen", "Dieser Bereich ist dein privater Atlas."],
  pt: ["O meu perfil Atlas", "Editar perfil", "Ver como membro", "Pessoas", "O teu perfil fica visível pelo alias para membros com sessão iniciada.", "Os teus amigos", "Encontrar pessoas", "Ainda sem amigos. Explora Pessoas e envia um pedido.", "Definições do perfil", "Amigos", "Fechar", "A carregar o perfil…", "Não foi possível carregar o perfil.", "Tentar novamente", "Esta secção é o teu Atlas privado."],
};

export default function MyAtlasSocialHeader({ avatarUrl, showAvatarImage, onEditAvatar, avatarInputRef, onAvatarSelected, onAvatarError }) {
  const { user } = useAuth();
  const { locale } = useLocale();
  const { state, error, refresh } = usePrivacyState();
  const [preview, setPreview] = useState(false);
  const previewDialog = useRef(null);
  useEffect(() => {
    if (preview && !previewDialog.current?.open) previewDialog.current?.showModal();
    if (!preview && previewDialog.current?.open) previewDialog.current.close();
  }, [preview]);
  const c = labels[locale] || labels.en;
  const local = (path) => toLocalePath(path, locale);
  const profile = state?.profile;
  const friends = (state?.contacts || []).filter((contact) => contact.state === "accepted");
  const interests = Array.isArray(profile?.interests) ? profile.interests : [];

  return (
    <header className="relative border-b border-white/10 bg-[radial-gradient(ellipse_at_100%_0%,#48305e_0%,transparent_65%),linear-gradient(145deg,#231d34,#151725)] px-5 pb-7 pt-6 sm:px-8 sm:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold tracking-wide text-cyan-200">{c[0]}</p>
        <Link href={local("/privacy-settings")} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm text-white hover:bg-white/10"><Pencil size={15} aria-hidden="true" />{c[1]}</Link>
      </div>
      {!profile ? (
        <div role="status" className="py-8 text-slate-300">
          {error ? c[12] : c[11]}
          {error && <button onClick={() => void refresh()} className="ml-3 min-h-11 text-cyan-200 underline">{c[13]}</button>}
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center">
            <button type="button" onClick={onEditAvatar} aria-label={c[1]} className="h-28 w-28 shrink-0 overflow-hidden rounded-[28px] border-2 border-cyan-200/50 bg-gradient-to-br from-cyan-200 to-fuchsia-200 text-4xl font-semibold text-[#211b33] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {showAvatarImage ? <img src={avatarUrl} alt="" onError={onAvatarError} className="h-full w-full object-cover" /> : profile.alias?.slice(0, 2).toUpperCase()}
            </button>
            <input ref={avatarInputRef} type="file" accept="image/*" onChange={onAvatarSelected} className="hidden" />
            <div className="min-w-0 flex-1">
              <h2 className="qa-display break-words text-3xl font-semibold tracking-tight text-white sm:text-4xl">{profile.alias}</h2>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-300">
                {profile.discovery_city && <span className="inline-flex items-center gap-1"><MapPin size={14} aria-hidden="true" />{profile.discovery_city}</span>}
                {profile.shared_pronouns && <span>{profile.shared_pronouns}</span>}
              </div>
              {profile.bio && <p className="mt-4 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-slate-200">{profile.bio}</p>}
            </div>
          </div>
          {interests.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{interests.map((interest) => <span key={interest} className="rounded-full border border-fuchsia-200/20 bg-fuchsia-200/[0.07] px-3 py-1.5 text-xs text-fuchsia-100">{interest}</span>)}</div>}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={() => setPreview(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-cyan-200 px-4 text-sm font-semibold text-[#111724]"><Eye size={16} aria-hidden="true" />{c[2]}</button>
            <Link href={local("/community?view=discovery")} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm text-white"><Users size={16} aria-hidden="true" />{c[3]}</Link>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-400">{c[4]} <Link href={local("/privacy-settings")} className="text-cyan-200 underline">{c[8]}</Link></p>
          <section className="mt-6 border-t border-white/10 pt-5" aria-label={c[5]}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-white">{c[5]} <span className="ml-1 text-slate-400">{friends.length}</span></h3><Link href={local("/community?view=discovery")} className="min-h-11 content-center text-sm text-cyan-200 hover:underline">{c[6]}</Link></div>
            {friends.length ? <div className="mt-2 flex flex-wrap gap-2">{friends.slice(0, 8).map((friend) => <Link key={friend.user_id} href={local(`/favorites?member=${encodeURIComponent(friend.user_id)}`)} className="min-h-11 content-center rounded-full border border-white/15 bg-white/5 px-4 text-sm text-white hover:border-cyan-200/40">{friend.alias}</Link>)}</div> : <p className="text-sm leading-6 text-slate-400">{c[7]}</p>}
          </section>
        </>
      )}
      <dialog ref={previewDialog} onCancel={() => setPreview(false)} aria-label={c[2]} className="m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-3xl border border-white/15 bg-[#0d0e18] p-4 text-white backdrop:bg-black/80 sm:p-8">
        {preview &&
        <div className="mx-auto max-w-3xl"><button type="button" onClick={() => setPreview(false)} className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-white"><X size={16} aria-hidden="true" />{c[10]}</button><PrivateMemberProfile target={user?.id} /></div>
        }
      </dialog>
    </header>
  );
}
