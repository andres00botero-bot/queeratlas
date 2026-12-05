"use client";

import { Bookmark, Check, LoaderCircle } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useAtlasCollections } from "@/features/favorites/useAtlasCollections";
import { useJoinRedirect } from "@/features/city/useJoinRedirect";

const COPY = {
  en: { follow: "Follow this city", following: "Following", signIn: "Sign in to follow", saving: "Saving…", retry: "Retry", error: "Could not update your cities. Retry to reload, then try again.", limit: "You can follow up to 24 cities.", add: "Keep this city in My Atlas", remove: "Unfollow this city" },
  es: { follow: "Seguir esta ciudad", following: "Siguiendo", signIn: "Entra para seguir", saving: "Guardando…", retry: "Reintentar", error: "No se pudieron actualizar tus ciudades. Recarga e inténtalo de nuevo.", limit: "Puedes seguir hasta 24 ciudades.", add: "Guarda esta ciudad en My Atlas", remove: "Dejar de seguir esta ciudad" },
  fr: { follow: "Suivre cette ville", following: "Ville suivie", signIn: "Se connecter pour suivre", saving: "Enregistrement…", retry: "Réessayer", error: "Impossible de mettre à jour vos villes. Rechargez, puis réessayez.", limit: "Vous pouvez suivre jusqu’à 24 villes.", add: "Retrouvez cette ville dans My Atlas", remove: "Ne plus suivre cette ville" },
  de: { follow: "Dieser Stadt folgen", following: "Gefolgt", signIn: "Zum Folgen anmelden", saving: "Wird gespeichert…", retry: "Erneut versuchen", error: "Deine Städte konnten nicht aktualisiert werden. Lade sie neu und versuche es noch einmal.", limit: "Du kannst bis zu 24 Städten folgen.", add: "Diese Stadt in My Atlas behalten", remove: "Dieser Stadt nicht mehr folgen" },
  pt: { follow: "Seguir esta cidade", following: "A seguir", signIn: "Entrar para seguir", saving: "A guardar…", retry: "Tentar novamente", error: "Não foi possível atualizar as tuas cidades. Recarrega e tenta novamente.", limit: "Podes seguir até 24 cidades.", add: "Guardar esta cidade no My Atlas", remove: "Deixar de seguir esta cidade" },
};

export default function FollowCityButton({ cityKey }) {
  const { user, isLoading } = useAuth();
  const { locale } = useLocale();
  const copy = COPY[locale] || COPY.en;
  const pathname = usePathname();
  const router = useRouter();
  const { redirectToJoinWithReturnTarget } = useJoinRedirect({ pathname, router });
  const key = String(cityKey || "").trim().toLowerCase().replaceAll("_", "-");
  const validKey = key.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key);
  const atlas = useAtlasCollections(user?.id, validKey);
  if (!validKey) return null;
  const cities = atlas.data.followedCities || [];
  const following = cities.includes(key);
  const atLimit = !following && cities.length >= 24;
  const busy = isLoading || atlas.loading || atlas.saving;
  const label = atlas.saving ? copy.saving : atlas.error ? copy.retry : !user ? copy.signIn : following ? copy.following : copy.follow;
  const Icon = busy ? LoaderCircle : following ? Check : Bookmark;

  const toggle = async () => {
    if (!user?.id) { redirectToJoinWithReturnTarget(pathname); return; }
    if (atlas.error) { await atlas.reload(); return; }
    if (busy || atLimit) return;
    const followedCities = following ? cities.filter((city) => city !== key) : [...cities, key];
    const saved = await atlas.updateDocument({ ...atlas.data, followedCities });
    if (saved) window.dispatchEvent(new CustomEvent("qa-atlas-collections-changed", { detail: { owner: user.id } }));
  };

  return (
    <div className="mt-4 max-w-md">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={following}
        aria-busy={busy}
        disabled={busy || atLimit}
        title={following ? copy.remove : copy.add}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-100 disabled:cursor-wait disabled:opacity-55 ${following ? "border-cyan-200/30 bg-cyan-200/10 text-cyan-100" : "border-white/20 bg-white/[0.04] text-white/85 hover:border-cyan-200/40 hover:text-cyan-100"}`}
      >
        <Icon size={16} aria-hidden="true" className={busy ? "animate-spin motion-reduce:animate-none" : ""} />
        {label}
      </button>
      {atlas.error ? <p role="status" className="mt-2 text-xs leading-5 text-amber-100">{copy.error}</p> : atLimit ? <p className="mt-2 text-xs leading-5 text-white/60">{copy.limit}</p> : null}
    </div>
  );
}
