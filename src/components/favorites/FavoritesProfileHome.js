"use client";

/* eslint-disable @next/next/no-img-element */

import MyAtlasSocialHeader from "@/components/favorites/MyAtlasSocialHeader";
import { useRouter } from "next/navigation";
import { Bookmark, CalendarDays, LockKeyhole, MapPin, Newspaper, Pencil, Plus, Sparkles, X } from "lucide-react";
import useNewsPreferences from "@/features/news/useNewsPreferences";
import { useLocale } from "@/components/i18n/LocaleProvider";

function initialsFor(name = "") {
  return String(name || "M").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "M";
}

export default function FavoritesProfileHome({
  isReadOnly = false,
  isLoading = false,
  error = "",
  displayName,
  displayInitials,
  avatarUrl,
  showAvatarImage,
  avatarInputRef,
  onAvatarSelected,
  onEditAvatar,
  onAvatarError,
  titleLabel,
  visibilityLabel,
  locationLabel,
  pronouns,
  about,
  vibeChips = [],
  citySignals = [],
  stats = [],
  recentSaves = [],
  friends = [],
  friendsLoading = false,
  memories = [],
  memoriesLoading = false,
  stories = [],
  storiesLoading = false,
  showStoryForm = false,
  storyForm,
  setStoryForm,
  onToggleStoryForm,
  onPublishStory,
  onUploadMoment,
  memoryInputRef,
  onMemoriesSelected,
  onRemoveMoment,
  onOpenFriend,
  onOpenRecentSave,
  onAddRecentSaveToTrip,
  onEditProfile,
  onCloseProfile,
  onFollow,
  isFollowed = false,
  onMessage,
  onReport,
}) {
  const router = useRouter();
  const { t } = useLocale();
  const { preferences: newsPreferences, loading: newsPreferencesLoading, togglePreference } = useNewsPreferences({ enabled: !isReadOnly });
  const savedStories = newsPreferences.filter((item) => item.preferenceType === "story");
  const followedNews = newsPreferences.filter((item) => item.preferenceType === "city" || item.preferenceType === "topic");
  const visibleLocation = locationLabel && locationLabel !== "Location not set" ? locationLabel : "";

  return (
    <section className="relative mb-8 overflow-hidden rounded-[24px] border border-white/10 bg-[#171525] shadow-[0_24px_72px_rgba(0,0,0,0.32)] sm:rounded-[28px]">
      <MyAtlasSocialHeader avatarUrl={avatarUrl} showAvatarImage={showAvatarImage} onEditAvatar={onEditAvatar} avatarInputRef={avatarInputRef} onAvatarSelected={onAvatarSelected} onAvatarError={onAvatarError} />
      <div className="relative px-5 pb-7 sm:px-8">
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 border-y border-white/10 py-4">
          {stats.filter((stat) => stat.label !== "Friends").map((stat) => <button key={stat.label} type="button" onClick={stat.onClick} className="text-left"><span className="block text-lg font-semibold text-white">{stat.value}</span><span className="text-[11px] uppercase tracking-[0.1em] text-white/44">{stat.label}</span></button>)}
        </div>

        {!isReadOnly ? <section className="mt-7" aria-labelledby="atlas-signature-heading"><div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#88d9d4]/72">Your Atlas signature</p><h3 id="atlas-signature-heading" className="mt-1 text-xl font-semibold tracking-[-0.03em] text-white">Cities that hold your story</h3></div><MapPin className="h-5 w-5 text-[#88d9d4]/54" aria-hidden="true" /></div>{citySignals.length ? <div className="mt-4 grid gap-2 sm:grid-cols-3">{citySignals.map((signal) => <button key={signal.city} type="button" onClick={() => stats.find((stat) => stat.label === "Cities")?.onClick?.()} className="rounded-[18px] border border-white/[0.09] bg-white/[0.035] p-4 text-left transition hover:border-[#88d9d4]/28 hover:bg-[#88d9d4]/[0.05]"><p className="truncate text-base font-semibold text-white">{signal.city}</p><p className="mt-2 text-xs leading-5 text-white/48">{signal.saved ? `${signal.saved} saved` : ""}{signal.saved && signal.visited ? " · " : ""}{signal.visited ? `${signal.visited} visited` : ""}{signal.trips ? `${(signal.saved || signal.visited) ? " · " : ""}${signal.trips} trip` : ""}</p></button>)}</div> : <p className="mt-3 text-sm text-white/48">Save a place or check in to start shaping your Atlas.</p>}</section> : null}

        {!isReadOnly ? (
          <div className="mt-7">
            <div className="flex items-end justify-between gap-3"><div><p className="text-[11px] uppercase tracking-[0.16em] text-cyan-100/66">{t("favorites.recentlySaved", "Recently saved")}</p><h3 className="mt-1 text-xl font-semibold text-white">{t("favorites.latestFinds", "Your latest finds")}</h3></div>{recentSaves.length > 0 ? <Bookmark className="h-5 w-5 text-cyan-100/46" aria-hidden="true" /> : null}</div>
            {recentSaves.length > 0 ? (
              <div className="mt-4 flex snap-x gap-3 overflow-x-auto pb-2">
                {recentSaves.slice(0, 5).map((item) => (
                  <article key={`${item.type}-${item.id}`} className="min-w-[12.5rem] snap-start rounded-[22px] border border-white/10 bg-[linear-gradient(145deg,rgba(255,255,255,0.075),rgba(255,255,255,0.025))] p-3 transition hover:border-cyan-100/28">
                    <button type="button" onClick={() => onOpenRecentSave(item)} className="block min-h-20 w-full rounded-[14px] p-1 text-left focus-visible:outline-2 focus-visible:outline-cyan-100/60">
                      <span className="text-[10px] uppercase tracking-[0.12em] text-fuchsia-100/62">{item.type === "event" ? t("favorites.event", "Event") : t("favorites.venue", "Venue")}</span>
                      <span className="mt-2 block line-clamp-2 text-sm font-semibold text-white">{item.name}</span>
                      <span className="mt-2 block text-xs text-white/48">{item.city}</span>
                    </button>
                    <button type="button" onClick={() => onAddRecentSaveToTrip?.(item)} className="mt-2 min-h-10 w-full rounded-full border border-[#f5a9c6]/20 bg-[#f5a9c6]/8 px-3 text-[11px] font-semibold text-[#ffd8e7] transition hover:border-[#f5a9c6]/38 hover:bg-[#f5a9c6]/14 focus-visible:outline-2 focus-visible:outline-[#f5a9c6]">+ {t("favorites.addToTrip", "Add to trip")}</button>
                  </article>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-white/48">{t("favorites.saveHint", "Save a venue or event and it will appear here.")}</p>}
          </div>
        ) : null}

        {!isReadOnly ? (
          <section className="mt-8 border-t border-white/10 pt-7" aria-labelledby="saved-news-heading">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-cyan-100/66">{t("favorites.yourNewsroom", "Your newsroom")}</p>
                <h3 id="saved-news-heading" className="mt-1 text-xl font-semibold text-white">{t("favorites.savedStories", "Saved stories")}</h3>
              </div>
              <Newspaper className="h-5 w-5 text-cyan-100/46" aria-hidden="true" />
            </div>

            {newsPreferencesLoading ? (
              <p className="mt-3 text-sm text-white/48">{t("favorites.loadingStories", "Loading your stories…")}</p>
            ) : savedStories.length > 0 ? (
              <div className="mt-4 divide-y divide-white/10 border-y border-white/10">
                {savedStories.slice(0, 5).map((story) => {
                  const metadata = story.metadata || {};
                  const href = metadata.href || `/now/news/${encodeURIComponent(story.targetId)}`;
                  return (
                    <article key={`saved-news-${story.targetId}`} className="flex items-center gap-3 py-3.5">
                      <button type="button" onClick={() => router.push(href)} className="min-w-0 flex-1 text-left focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-cyan-100/60">
                        <span className="text-[9px] font-semibold uppercase tracking-[0.13em] text-fuchsia-100/62">{metadata.storyType || t("favorites.queerNews", "Queer news")}{metadata.city ? ` · ${metadata.city}` : ""}</span>
                        <span className="mt-1.5 block line-clamp-2 text-sm font-semibold leading-5 text-white/88">{metadata.title || t("favorites.savedStory", "Saved story")}</span>
                        <span className="mt-1 block text-[10px] text-white/38">{metadata.sourceName || t("favorites.atlasDesk", "Queer Atlas desk")}</span>
                      </button>
                      <button type="button" onClick={() => togglePreference({ preferenceType: "story", targetId: story.targetId, metadata })} aria-label={`${t("favorites.removeSavedStory", "Remove saved story")}: ${metadata.title || t("favorites.story", "story")}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 text-white/42 transition hover:border-rose-200/30 hover:text-rose-100 focus-visible:outline-2 focus-visible:outline-rose-100/60">
                        <X size={14} aria-hidden="true" />
                      </button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-sm text-white/48">{t("favorites.storySaveHint", "Save a story from Queer World News and it will appear here.")}</p>
            )}

            {followedNews.length > 0 ? (
              <div className="mt-5">
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/38">{t("favorites.following", "Following")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {followedNews.map((item) => (
                    <button key={`followed-news-${item.preferenceType}-${item.targetId}`} type="button" onClick={() => togglePreference({ preferenceType: item.preferenceType, targetId: item.targetId, metadata: item.metadata })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3 text-[11px] text-white/68 transition hover:border-white/26 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-100/60">
                      {item.preferenceType === "city" ? <MapPin size={12} aria-hidden="true" /> : <Bookmark size={12} aria-hidden="true" />}
                      {item.metadata?.label || item.targetId.replaceAll("_", " ")}
                      <X size={11} aria-hidden="true" className="ml-0.5 text-white/38" />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        <div className="mt-8 border-t border-white/10 pt-7">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[11px] uppercase tracking-[0.16em] text-amber-100/66">{t("favorites.momentsStories", "Moments & stories")}</p><h3 className="mt-1 text-xl font-semibold text-white">{t("favorites.placesRemembering", "Places worth remembering")}</h3></div>{!isReadOnly ? <div className="flex gap-2"><button type="button" onClick={onUploadMoment} className="rounded-full border border-white/14 px-3 py-1.5 text-[11px] text-white/72"><Plus className="mr-1 inline h-3.5 w-3.5" />{t("favorites.photo", "Photo")}</button><button type="button" onClick={onToggleStoryForm} className="rounded-full border border-fuchsia-200/24 bg-fuchsia-200/10 px-3 py-1.5 text-[11px] text-fuchsia-100"><Plus className="mr-1 inline h-3.5 w-3.5" />{t("favorites.story", "Story")}</button></div> : null}</div>
          {!isReadOnly ? <input ref={memoryInputRef} type="file" accept="image/*" multiple onChange={onMemoriesSelected} className="hidden" /> : null}
          {showStoryForm && !isReadOnly ? <form onSubmit={onPublishStory} className="mt-4 space-y-2 border-l-2 border-fuchsia-200/24 pl-4"><div className="grid gap-2 sm:grid-cols-3"><input value={storyForm.title} onChange={(event) => setStoryForm((current) => ({ ...current, title: event.target.value }))} placeholder={t("favorites.storyTitle", "Story title")} required className="rounded-xl border border-white/10 bg-black/24 px-3 py-2 text-sm outline-none" /><input value={storyForm.city} onChange={(event) => setStoryForm((current) => ({ ...current, city: event.target.value }))} placeholder={t("favorites.city", "City")} className="rounded-xl border border-white/10 bg-black/24 px-3 py-2 text-sm outline-none" /><input value={storyForm.category} onChange={(event) => setStoryForm((current) => ({ ...current, category: event.target.value }))} placeholder={t("favorites.category", "Category")} className="rounded-xl border border-white/10 bg-black/24 px-3 py-2 text-sm outline-none" /></div><textarea value={storyForm.body} onChange={(event) => setStoryForm((current) => ({ ...current, body: event.target.value }))} placeholder={t("favorites.tellStory", "Tell the story…")} required className="min-h-24 w-full rounded-xl border border-white/10 bg-black/24 px-3 py-2 text-sm outline-none" /><button type="submit" className="rounded-full bg-fuchsia-200 px-4 py-2 text-xs font-semibold text-[#230c20]">{t("favorites.publishStory", "Publish story")}</button></form> : null}

          {memoriesLoading ? <p className="mt-4 text-sm text-white/48">{t("favorites.loadingMoments", "Loading moments…")}</p> : memories.length > 0 ? <div className="mt-4 grid grid-cols-3 gap-2">{memories.slice(0, 5).map((memory, index) => <div key={memory.id} className={`group relative overflow-hidden rounded-[20px] ${index === 0 ? "col-span-2 row-span-2" : ""}`}><img src={memory.url} alt={`${displayName} memory ${index + 1}`} className={`${index === 0 ? "h-64" : "h-[7.75rem]"} w-full object-cover`} />{!isReadOnly ? <button type="button" onClick={() => onRemoveMoment(memory.id)} className="absolute right-2 top-2 rounded-full bg-black/66 px-2 py-1 text-[9px] text-white opacity-0 transition group-hover:opacity-100">{t("favorites.remove", "Remove")}</button> : null}</div>)}</div> : null}

          {storiesLoading ? <p className="mt-4 text-sm text-white/48">{t("favorites.loadingStoriesList", "Loading stories…")}</p> : stories.length > 0 ? <div className="mt-5 divide-y divide-white/10">{stories.slice(0, 3).map((story) => <article key={story.id} className="py-4 first:pt-0"><div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-fuchsia-100/56"><CalendarDays className="h-3.5 w-3.5" />{story.category || t("favorites.story", "Story")}{story.city ? ` · ${story.city}` : ""}</div><h4 className="mt-2 text-base font-semibold text-white">{story.title}</h4><p className="mt-1 line-clamp-3 text-sm leading-6 text-white/58">{story.excerpt || story.body}</p></article>)}</div> : memories.length === 0 ? <p className="mt-4 text-sm text-white/48">{isReadOnly ? t("favorites.noPublicMoments", "No public moments yet.") : t("favorites.addMomentHint", "Add a photo or story when something feels worth remembering.")}</p> : null}
        </div>
      </div>
    </section>
  );
}
