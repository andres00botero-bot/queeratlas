"use client";

import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from "react";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { PrivateMemberProfile } from "@/components/community/MemberPrivacy";
import { privateAvatar } from "@/lib/memberPrivacy";
import { prepareMemberImage } from "@/lib/memberImages";

import CalendarMonthExperience from "@/features/favorites/calendar/CalendarMonthExperience";

import "../signal-motion.css";
import { supabase } from "@/lib/supabase";

import { useAuth } from "@/lib/auth";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { cityCoreConfig as cityConfig } from "@/lib/cityCore";
import { fetchFavoriteItems } from "@/lib/favoriteItemsData";
import { addReport, subscribeBlockedItems, syncBlockedItemsFromCloud } from "@/lib/moderation";
import { getMemberProfile } from "@/lib/memberProfile";
import { getMemberTitleMeta } from "@/lib/communityRanking";
import { readLocalJson, writeLocalJson, writeLocalValue } from "@/lib/storage";

import { useActionToast } from "@/lib/useActionToast";
import { showActionFeedback } from "@/lib/actionFeedback";

import { resolvePrimaryVibeKey, resolvePrimaryVibeLabel } from "@/lib/vibeDisplay";

import { cityPath, citySelectionPath } from "@/lib/cityRouting";
import { formatCityLabel, formatDate, normalizeCityKey, isMissingTableError } from "@/features/favorites/favoritesPageUtils";
import { ADDED_STORAGE_KEY, FAVORITES_STORAGE_KEY } from "@/features/favorites/favoritesStateDefaults";

import { addFollowingUserIdLocalState, buildAddedEntriesFromFavoriteRows, buildFavoriteIdsFromRows, buildLocalAddedEntries, computeMissingFavorites, mergeFavoriteIds, normalizeFavoriteIds, removeFavoriteLocalState, removeFollowingLocalState } from "@/features/favorites/logic/favoritesMutations";
import { buildProfileFormState, resolveGreetingByHour, resolveMemberDisplayName, selectStoredProfile } from "@/features/favorites/logic/favoritesProfile";
import { buildBlockedLookup, hasTrustNetworkMissingTables, mergeTrustMembersWithProfileRows, normalizeTrustNetworkRows, normalizeFollowingTargetIds } from "@/features/favorites/logic/favoritesNetwork";
import { buildCityLabelLookup, computeAllCities, computeRecentSaves, computeSavedEvents, computeSavedPlaces, computeTopVibe } from "@/features/favorites/logic/favoritesSummary";
import { computeContributionCountsFromCollections, computeFollowingProfiles } from "@/features/favorites/logic/favoritesInsights";

import ActionToast from "@/components/ui/ActionToast";
import BrandMark from "@/components/ui/BrandMark";
import PageControls from "@/components/ui/PageControls";
import PageOpeningState from "@/components/ui/PageOpeningState";

import { toLocalePath } from "@/lib/i18n/localeRouting";
import FavoritesProfileHome from "@/components/favorites/FavoritesProfileHome";
import { useFavoritesStateController } from "@/features/favorites/useFavoritesStateController";
import { getAtlasCopy } from "@/lib/i18n/atlasCollections";
import { saveEventReminder, loadEventReminderModes } from "@/lib/memberCalendarReminders";
import { useMemberCalendarState } from "@/features/favorites/useMemberCalendarState";

const AtlasCollections = dynamic(() => import("@/components/favorites/AtlasCollections"));

const FAVORITES_PROFILE_EXTRAS_STORAGE_KEY = "qa_favorites_profile_extras_v1";
const FAVORITES_PROFILE_MEMORIES_STORAGE_KEY = "qa_favorites_profile_memories_v1";
const FAVORITES_PERSONAL_CALENDAR_STORAGE_KEY = "qa_favorites_personal_calendar_v1";
const FAVORITES_CALENDAR_REMINDER_STORAGE_KEY = "qa_favorites_calendar_reminders_v1";
const FAVORITES_CALENDAR_LAST_ALERT_DAY_STORAGE_KEY = "qa_favorites_calendar_last_alert_day_v1";
const FAVORITES_CALENDAR_VIEW_STORAGE_KEY = "qa_favorites_calendar_view_v1";
const FAVORITES_CALENDAR_GOING_STORAGE_KEY = "qa_favorites_calendar_going_v1";
const MEMBER_AVATAR_BUCKET = "member-avatars";

function formatCalendarDateKey(date = new Date()) {
  const current = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(current.getTime())) return "";
  const year = current.getFullYear();
  const month = String(current.getMonth() + 1).padStart(2, "0");
  const day = String(current.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getCalendarDateKey(value = "") {
  const raw = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  return formatCalendarDateKey(new Date(raw));
}

function getCalendarMonthKey(date = new Date()) {
  const current = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(current.getTime())) return formatCalendarDateKey(new Date()).slice(0, 7);
  return `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`;
}

function buildCalendarMonthCells(monthKey = getCalendarMonthKey()) {
  const [year, month] = String(monthKey || "").split("-").map(Number);
  const firstDay = new Date(year || new Date().getFullYear(), (month || 1) - 1, 1);
  const start = new Date(firstDay);
  start.setDate(firstDay.getDate() - ((firstDay.getDay() + 6) % 7));
  return Array.from({ length: 42 }).map((_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const dateKey = formatCalendarDateKey(date);
    return {
      date,
      dateKey,
      dayNumber: date.getDate(),
      isCurrentMonth: date.getMonth() === firstDay.getMonth(),
    };
  });
}

function decodeVapidPublicKey(value = "") {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = `${value}${padding}`.replaceAll("-", "+").replaceAll("_", "/");
  const bytes = window.atob(base64);
  return Uint8Array.from(bytes, (character) => character.charCodeAt(0));
}

function normalizePersonalCalendarItem(raw = {}) {
  const title = String(raw?.title || "").trim().slice(0, 120);
  const dateKey = getCalendarDateKey(raw?.date);
  if (!title || !dateKey) return null;
  const reminderMode = ["day_before", "day_of", "hour_before"].includes(String(raw?.reminderMode || ""))
    ? String(raw.reminderMode)
    : "off";
  return {
    id: String(raw?.id || `personal-${Date.now()}`),
    title,
    type: String(raw?.type || "plan").trim().slice(0, 40) || "plan",
    date: dateKey,
    time: String(raw?.time || "").trim().slice(0, 8),
    city: String(raw?.city || "").trim().slice(0, 80),
    notes: String(raw?.notes || "").trim().slice(0, 500),
    reminderMode,
    createdAt: String(raw?.createdAt || new Date().toISOString()),
  };
}

function isAvatarColumnMissingError(error) {
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || "").toLowerCase();
  if (code === "42703" || code === "PGRST204") return true;
  if (!message) return false;
  const mentionsAvatarField =
    message.includes("avatar_url") ||
    message.includes("avatar_path");
  return mentionsAvatarField && (message.includes("does not exist") || message.includes("schema cache"));
}

function isProfileMemoriesTableMissingError(error) {
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || "").toLowerCase();
  if (code === "42P01" || code === "PGRST204") return true;
  return message.includes("qa_member_profile_memories") && message.includes("does not exist");
}

function isProfileStoryUserIdMissingError(error) {
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || "").toLowerCase();
  return (code === "42703" || code === "PGRST204") && message.includes("user_id");
}

function isCommunityContributionSchemaError(error) {
  const code = String(error?.code || "").toUpperCase();
  const message = `${error?.message || ""} ${error?.details || ""}`.toLowerCase();
  return code === "42P01" || code === "42703" || code === "PGRST204" ||
    (message.includes("does not exist") && (message.includes("community_") || message.includes("user_id")));
}

function resolveAvatarUrlFromRow(row) {
  // Legacy relationship cards must never revive public image URLs.
  void row;
  return "";
}

function sanitizeProfileExtras(raw = {}) {
  return {
    about: String(raw?.about || "").slice(0, 300),
    visibility: ["hidden"].includes(String(raw?.visibility || "hidden"))
      ? String(raw?.visibility || "hidden")
      : "hidden",
    birthday: String(raw?.birthday || "").slice(0, 20),
    vibe: String(raw?.vibe || "").slice(0, 80),
    phone: String(raw?.phone || "").slice(0, 40),
    contactEmail: String(raw?.contactEmail || "").slice(0, 120),
  };
}

function createProfileClientId(prefix = "profile") {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function mapProfileStoryRow(row = {}) {
  return {
    id: String(row?.id || createProfileClientId("story")),
    userId: String(row?.user_id || ""),
    title: String(row?.title || "").trim(),
    city: String(row?.city || "").trim(),
    author: String(row?.author || "Member").trim() || "Member",
    category: String(row?.category || "Profile").trim() || "Profile",
    excerpt: String(row?.excerpt || "").trim(),
    body: String(row?.body || "").trim(),
    createdAt: String(row?.created_at || row?.createdAt || new Date().toISOString()),
  };
}

const PREMIUM_VIBE_CHIP_META = {
  midnight_pulse: { label: "Midnight Pulse", tone: "border-fuchsia-300/70 bg-fuchsia-300/26 text-fuchsia-50" },
  festival_heart: { label: "Festival Heart", tone: "border-amber-300/70 bg-amber-300/26 text-amber-50" },
  soft_chaos: { label: "Soft Chaos", tone: "border-pink-300/70 bg-pink-300/26 text-pink-50" },
  underground_ritual: { label: "Underground Ritual", tone: "border-violet-300/70 bg-violet-300/26 text-violet-50" },
  chosen_family: { label: "Chosen Family", tone: "border-emerald-300/70 bg-emerald-300/26 text-emerald-50" },
  techno: { label: "Techno", tone: "border-indigo-300/70 bg-indigo-300/26 text-indigo-50" },
  electronic: { label: "Neon Current", tone: "border-cyan-300/70 bg-cyan-300/26 text-cyan-50" },
  neon_current: { label: "Neon Current", tone: "border-cyan-300/70 bg-cyan-300/26 text-cyan-50" },
  festivals: { label: "Festival Heart", tone: "border-amber-300/70 bg-amber-300/26 text-amber-50" },
  festival: { label: "Festival Heart", tone: "border-amber-300/70 bg-amber-300/26 text-amber-50" },
  underground: { label: "Underground Ritual", tone: "border-violet-300/70 bg-violet-300/26 text-violet-50" },
  late: { label: "Late Night Rituals", tone: "border-rose-300/70 bg-rose-300/26 text-rose-50" },
  nights: { label: "Late Night Rituals", tone: "border-rose-300/70 bg-rose-300/26 text-rose-50" },
  late_night_rituals: { label: "Late Night Rituals", tone: "border-rose-300/70 bg-rose-300/26 text-rose-50" },
  social: { label: "Chosen Family Energy", tone: "border-emerald-300/70 bg-emerald-300/26 text-emerald-50" },
  mixed: { label: "Open Circle", tone: "border-sky-300/70 bg-sky-300/26 text-sky-50" },
  leather: { label: "Leather Signal", tone: "border-stone-300/70 bg-stone-300/26 text-stone-50" },
  leather_signal: { label: "Leather Signal", tone: "border-stone-300/70 bg-stone-300/26 text-stone-50" },
  house_heat: { label: "House Heat", tone: "border-orange-300/70 bg-orange-300/26 text-orange-50" },
  ballroom_energy: { label: "Ballroom Energy", tone: "border-teal-300/70 bg-teal-300/26 text-teal-50" },
  drag_after_dark: { label: "Drag After Dark", tone: "border-fuchsia-400/70 bg-fuchsia-400/26 text-fuchsia-50" },
  rooftop_sunset: { label: "Rooftop Sunset", tone: "border-yellow-300/70 bg-yellow-300/26 text-yellow-50" },
  art_house_nights: { label: "Art House Nights", tone: "border-purple-300/70 bg-purple-300/26 text-purple-50" },
  queer_wellness: { label: "Queer Wellness", tone: "border-lime-300/70 bg-lime-300/26 text-lime-50" },
  pop: { label: "Pop Euphoria", tone: "border-pink-300/70 bg-pink-300/26 text-pink-50" },
};

const PROFILE_VIBE_PRESETS = [
  { key: "midnight_pulse", label: "Midnight Pulse" },
  { key: "festival_heart", label: "Festival Heart" },
  { key: "soft_chaos", label: "Soft Chaos" },
  { key: "underground_ritual", label: "Underground Ritual" },
  { key: "chosen_family", label: "Chosen Family" },
  { key: "techno", label: "Techno" },
  { key: "neon_current", label: "Neon Current" },
  { key: "late_night_rituals", label: "Late Night Rituals" },
  { key: "leather_signal", label: "Leather Signal" },
  { key: "house_heat", label: "House Heat" },
  { key: "ballroom_energy", label: "Ballroom Energy" },
  { key: "drag_after_dark", label: "Drag After Dark" },
  { key: "rooftop_sunset", label: "Rooftop Sunset" },
  { key: "art_house_nights", label: "Art House Nights" },
  { key: "queer_wellness", label: "Queer Wellness" },
];

function resolveProfileVibeChips(vibeRaw = "", fallbackVibe = "") {
  const source = String(vibeRaw || "").trim();
  const tokens = (source || String(fallbackVibe || "mixed"))
    .split(/[,+/|]/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);

  const uniqueTokens = [];
  tokens.forEach((token) => {
    if (!uniqueTokens.includes(token)) {
      uniqueTokens.push(token);
    }
  });

  return uniqueTokens.slice(0, 5).map((token) => {
    const preset = PREMIUM_VIBE_CHIP_META[token];
    if (preset) {
      return { key: token, label: preset.label, tone: preset.tone };
    }
    return {
      key: token,
      label: token
        .split(/\s+/)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" "),
      tone: "border-white/22 bg-white/10 text-white/86",
    };
  });
}

export default function FavoritesPage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#0B1220]" />}><ProfileRouteGate /></Suspense>;
}

function ProfileRouteGate() {
  const params = useSearchParams();
  const { user, isLoading } = useAuth();
  const target = params.get("member") || "";
  if (isLoading) return <main className="min-h-screen bg-[#0B1220]" />;
  if (target && target !== user?.id) return <main className="min-h-screen bg-[#0B1220] px-4 py-8 pb-28"><div className="mx-auto max-w-2xl"><PrivateMemberProfile target={target} /></div></main>;
  return <FavoritesPageContent key={user?.id || "guest"} />;
}

function FavoritesPageContent() {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [profileRouteParams, setProfileRouteParams] = useState({
    member: "",
    memberName: "",
    memberAvatar: "",
    tab: "",
  });

  const { isReady, setIsReady, memberName, setMemberName, setIsEditingProfile, profileForm, setProfileForm, favorites, setFavorites, added, setAdded, places, setPlaces, events, setEvents, isAtlasLoading, setIsAtlasLoading, atlasLoadError, setAtlasLoadError, blockedItems, setBlockedItems, syncWarning, setSyncWarning, memberRank, setMemberRank, networkMembers, setNetworkMembers, followingUserIds, setFollowingUserIds, followingFeedRows, setFollowingFeedRows, setNetworkLoading, setNetworkWarning, nowTs, setNowTs } = useFavoritesStateController();
  const {
    isMember,
    isLoading: isAuthLoading,
    user,
    memberName: authMemberName,
    memberProfile,
    updateMemberProfile,
    updateMemberAvatar,
  } = useAuth();
  const { toast, showToast } = useActionToast();

  const [activeProfileTab, setActiveProfileTab] = useState("about");
  const [calendarReminderBusy, setCalendarReminderBusy] = useState(false);
  const [atlasDataOwner, setAtlasDataOwner] = useState("");
  const calendarReminderBusyRef = useRef(false);
  const calendarOwnerRef = useRef(user?.id);
  useEffect(() => {
    calendarOwnerRef.current = user?.id;
    calendarReminderBusyRef.current = false;
    queueMicrotask(() => setCalendarReminderBusy(false));
  }, [user?.id]);
  const atlasCopy = getAtlasCopy(locale);

  const [calendarReminderByEventId, setCalendarReminderByEventId] = useMemberCalendarState(user?.id, FAVORITES_CALENDAR_REMINDER_STORAGE_KEY, {});
  const [personalCalendarItems, setPersonalCalendarItems] = useMemberCalendarState(user?.id, FAVORITES_PERSONAL_CALENDAR_STORAGE_KEY, []);
  const [selectedCalendarDateKey, setSelectedCalendarDateKey] = useState(() =>
    formatCalendarDateKey(new Date())
  );
  const [calendarMonthKey, setCalendarMonthKey] = useState(() => getCalendarMonthKey(new Date()));
  const [calendarView, setCalendarView] = useState(() => {
    const storedView = readLocalJson(FAVORITES_CALENDAR_VIEW_STORAGE_KEY, "agenda");
    return storedView === "month" ? "month" : "agenda";
  });
  const [calendarGoingByEventId, setCalendarGoingByEventId] = useMemberCalendarState(user?.id, FAVORITES_CALENDAR_GOING_STORAGE_KEY, {});
  const [calendarPushState, setCalendarPushState] = useState("idle");
  const [calendarItemForm, setCalendarItemForm] = useState(() => ({
    title: "",
    type: "personal",
    date: formatCalendarDateKey(new Date()),
    time: "",
    city: "",
    notes: "",
    reminderMode: "off",
  }));
  const [isEditingAbout, setIsEditingAbout] = useState(false);
  const [profileExtras, setProfileExtras] = useState({
    about: "",
    visibility: "hidden",
    birthday: "",
    vibe: "",
    phone: "",
    contactEmail: "",
  });
  const [profileAvatarDataUrl, setProfileAvatarDataUrl] = useState("");
  const [profileAvatarLoadFailed, setProfileAvatarLoadFailed] = useState(false);
  const [profileMemories, setProfileMemories] = useState(() =>
    readLocalJson(FAVORITES_PROFILE_MEMORIES_STORAGE_KEY, [])
  );
  useEffect(() => {
    if (!user?.id || !profileMemories.length) return;
    let active = true;
    const renew = async () => {
      const renewed = await Promise.all(profileMemories.map(async memory => ({
        ...memory,
        url: String(memory.storagePath || "").startsWith(`${user.id}/`) ? await privateAvatar(memory.storagePath) : "",
      })));
      if (active) setProfileMemories(renewed);
    };
    const timer = setInterval(renew, 20000);
    window.addEventListener("focus", renew);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", renew); };
  }, [user?.id, profileMemories]);
  const [viewedProfile, setViewedProfile] = useState(null);
  const [viewedProfileLoading, setViewedProfileLoading] = useState(false);
  const [viewedProfileError, setViewedProfileError] = useState("");
  const [viewedProfileMemories, setViewedProfileMemories] = useState([]);
  const [viewedProfileMemoriesLoading, setViewedProfileMemoriesLoading] = useState(false);
  const [profileStories, setProfileStories] = useState([]);
  const [viewedProfileStories, setViewedProfileStories] = useState([]);
  const [profileStoriesLoading, setProfileStoriesLoading] = useState(false);
  const [showProfileStoryForm, setShowProfileStoryForm] = useState(false);
  const [profileStoryForm, setProfileStoryForm] = useState({
    title: "",
    city: "",
    category: "Profile",
    excerpt: "",
    body: "",
  });
  const [viewedProfileFriends, setViewedProfileFriends] = useState([]);
  const [viewedProfileFriendsLoading, setViewedProfileFriendsLoading] = useState(false);
  const [viewedMemberRank, setViewedMemberRank] = useState(null);
  const [viewedContributionCounts, setViewedContributionCounts] = useState({
    stories: 0,
    guides: 0,
    ideas: 0,
    topics: 0,
    total: 0,
  });
  const [ownContributionCounts, setOwnContributionCounts] = useState({
    stories: 0,
    guides: 0,
    ideas: 0,
    topics: 0,
    total: 0,
  });

  const favoritesControlsRef = useRef(null);
  const favoritesControlButtonsRef = useRef({});
  const avatarFileInputRef = useRef(null);
  const memoryFileInputRef = useRef(null);

  const viewedMemberId = String(profileRouteParams.member || "").trim();
  const viewedMemberNameParam = String(profileRouteParams.memberName || "").trim();
  const viewedMemberAvatarParam = String(profileRouteParams.memberAvatar || "").trim();
  const viewedTab = String(profileRouteParams.tab || "").trim().toLowerCase();
  const isViewingAnotherMember = Boolean(viewedMemberId && viewedMemberId !== String(user?.id || ""));

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const syncRouteParams = () => {
      const params = new URLSearchParams(window.location.search || "");
      setProfileRouteParams({
        member: String(params.get("member") || "").trim(),
        memberName: String(params.get("member_name") || "").trim(),
        memberAvatar: String(params.get("member_avatar") || "").trim(),
        tab: String(params.get("tab") || "").trim(),
      });
    };
    queueMicrotask(syncRouteParams);
    window.addEventListener("popstate", syncRouteParams);
    return () => window.removeEventListener("popstate", syncRouteParams);
  }, []);

  useEffect(() => {
    if (["about", "saved", "calendar"].includes(viewedTab)) {
      queueMicrotask(() => {
        setActiveProfileTab(viewedTab);
      });
    }
  }, [viewedTab]);

  useEffect(() => {
    if (!isViewingAnotherMember) return;
    queueMicrotask(() => {
      setIsEditingAbout(false);
      setIsEditingProfile(false);
    });
  }, [isViewingAnotherMember, setIsEditingAbout, setIsEditingProfile]);

  useEffect(() => {
    let active = true;

    if (isAuthLoading || !isMember) {
      queueMicrotask(() => {
        setViewedProfile(null);
        setViewedProfileLoading(false);
        setViewedProfileError("");
        setViewedMemberRank(null);
        setViewedContributionCounts({
          stories: 0,
          guides: 0,
          ideas: 0,
          topics: 0,
          total: 0,
        });
      });
      return () => {
        active = false;
      };
    }

    if (!isViewingAnotherMember) {
      queueMicrotask(() => {
        setViewedProfile(null);
        setViewedProfileLoading(false);
        setViewedProfileError("");
        setViewedMemberRank(null);
        setViewedContributionCounts({
          stories: 0,
          guides: 0,
          ideas: 0,
          topics: 0,
          total: 0,
        });
      });
      return () => {
        active = false;
      };
    }

    queueMicrotask(() => {
      setViewedProfile({
        userId: viewedMemberId,
        displayName: viewedMemberNameParam || "Member",
        pronouns: "",
        homeCity: "",
        residentCountry: "",
        about: "",
        vibe: "",
        visibility: "hidden",
        avatarUrl: viewedMemberAvatarParam,
        createdAt: "",
      });
    });
    queueMicrotask(() => {
      setViewedProfileLoading(true);
      setViewedProfileError("");
    });

    queueMicrotask(async () => {
      let profileRes = await supabase
        .from("member_profiles")
        .select("user_id, display_name, pronouns, home_city, resident_country, about, vibe, visibility, avatar_url, avatar_path, created_at")
        .eq("user_id", viewedMemberId)
        .maybeSingle();
      if (profileRes.error) {
        profileRes = await supabase
          .from("member_profiles")
          .select("user_id, display_name, pronouns, home_city, resident_country, about, vibe, visibility, avatar_url, avatar_path")
          .eq("user_id", viewedMemberId)
          .maybeSingle();
      }
      const { data, error } = profileRes;

      if (!active) return;

      if (error || !data) {
        setViewedProfileLoading(false);
        setViewedProfileError("Profile opened, but some member details are private or unavailable.");
        return;
      }

      setViewedProfile({
        userId: String(data.user_id || viewedMemberId),
        displayName: String(data.display_name || viewedMemberNameParam || "Member"),
        pronouns: String(data.pronouns || ""),
        homeCity: String(data.home_city || ""),
        residentCountry: String(data.resident_country || ""),
        about: String(data.about || ""),
        vibe: String(data.vibe || ""),
        visibility: String(data.visibility || "members"),
        avatarUrl: resolveAvatarUrlFromRow(data) || viewedMemberAvatarParam,
        createdAt: String(data.created_at || ""),
      });
      setViewedProfileLoading(false);
      setViewedProfileError("");
    });

    return () => {
      active = false;
    };
  }, [isAuthLoading, isMember, isViewingAnotherMember, viewedMemberAvatarParam, viewedMemberId, viewedMemberNameParam, user?.id]);

  useEffect(() => {
    let active = true;
    if (isAuthLoading || !isMember || !isViewingAnotherMember || !viewedMemberId) {
      queueMicrotask(() => {
        setViewedMemberRank(null);
        setViewedContributionCounts({
          stories: 0,
          guides: 0,
          ideas: 0,
          topics: 0,
          total: 0,
        });
      });
      return () => {
        active = false;
      };
    }

    queueMicrotask(async () => {
      const leaderboardPromise = supabase
        .from("qa_member_leaderboard")
        .select("*")
        .eq("user_id", viewedMemberId)
        .maybeSingle();

      const countStoriesPromise = supabase
        .from("community_stories")
        .select("*", { count: "exact", head: true })
        .eq("user_id", viewedMemberId);
      const countGuidesPromise = supabase
        .from("community_guides")
        .select("*", { count: "exact", head: true })
        .eq("user_id", viewedMemberId);
      const countIdeasPromise = supabase
        .from("community_ideas")
        .select("*", { count: "exact", head: true })
        .eq("user_id", viewedMemberId);
      const countTopicsPromise = supabase
        .from("community_topics")
        .select("*", { count: "exact", head: true })
        .eq("user_id", viewedMemberId);

      const [leaderboardRes, storiesRes, guidesRes, ideasRes, topicsRes] = await Promise.all([
        leaderboardPromise,
        countStoriesPromise,
        countGuidesPromise,
        countIdeasPromise,
        countTopicsPromise,
      ]);

      if (!active) return;

      setViewedMemberRank(leaderboardRes?.error ? null : leaderboardRes?.data || null);

      const stories = Number(storiesRes?.count || 0);
      const guides = Number(guidesRes?.count || 0);
      const ideas = Number(ideasRes?.count || 0);
      const topics = Number(topicsRes?.count || 0);
      const total = stories + guides + ideas + topics;

      if (
        storiesRes?.error ||
        guidesRes?.error ||
        ideasRes?.error ||
        topicsRes?.error
      ) {
        const fallbackTotal = Number(leaderboardRes?.data?.score || 0);
        setViewedContributionCounts({
          stories: 0,
          guides: 0,
          ideas: 0,
          topics: 0,
          total: Number.isFinite(fallbackTotal) ? fallbackTotal : 0,
        });
        return;
      }

      setViewedContributionCounts({ stories, guides, ideas, topics, total });
    });

    return () => {
      active = false;
    };
  }, [isAuthLoading, isMember, isViewingAnotherMember, viewedMemberId]);

  const currentUserId = String(user?.id || "");
  const loadOwnContributionCounts = useCallback(async () => {
    if (!isReady || !isMember || !currentUserId) {
      setOwnContributionCounts({ stories: 0, guides: 0, ideas: 0, topics: 0, total: 0 });
      return;
    }

    const userId = currentUserId;
    const displayName = String(memberProfile?.displayName || authMemberName || memberName || "")
      .trim()
      .toLowerCase();

    const countRowsForTable = async (table) => {
      let response = await supabase
        .from(table)
        .select("id,user_id,author")
        .order("created_at", { ascending: false })
        .limit(1000);

      if (response.error && isCommunityContributionSchemaError(response.error)) {
        response = await supabase
          .from(table)
          .select("id,author")
          .order("created_at", { ascending: false })
          .limit(1000);
      }

      if (response.error) return null;

      const seen = new Set();
      (Array.isArray(response.data) ? response.data : []).forEach((row) => {
        const id = String(row?.id || "");
        if (!id) return;
        const rowUserId = String(row?.user_id || "").trim();
        const rowAuthor = String(row?.author || "").trim().toLowerCase();
        if (rowUserId === userId || (displayName && rowAuthor === displayName)) {
          seen.add(id);
        }
      });
      return seen.size;
    };

    const [stories, guides, ideas, topics] = await Promise.all([
      countRowsForTable("community_stories"),
      countRowsForTable("community_guides"),
      countRowsForTable("community_ideas"),
      countRowsForTable("community_topics"),
    ]);

    if ([stories, guides, ideas, topics].some((value) => value === null)) {
      const localStories = readLocalJson("qa_community_stories", []);
      const localGuides = readLocalJson("qa_community_guides", []);
      const localIdeas = readLocalJson("qa_community_ideas", []);
      const localTopics = readLocalJson("qa_community_topics", []);
      setOwnContributionCounts(
        computeContributionCountsFromCollections({
          stories: localStories,
          guides: localGuides,
          ideas: localIdeas,
          topics: localTopics,
          memberIdentity: memberProfile?.displayName || authMemberName || memberName || "",
        })
      );
      return;
    }

    const nextCounts = {
      stories: Number(stories || 0),
      guides: Number(guides || 0),
      ideas: Number(ideas || 0),
      topics: Number(topics || 0),
    };
    setOwnContributionCounts({
      ...nextCounts,
      total: nextCounts.stories + nextCounts.guides + nextCounts.ideas + nextCounts.topics,
    });
  }, [authMemberName, currentUserId, isMember, isReady, memberName, memberProfile?.displayName]);

  useEffect(() => {
    if (!isReady || !isMember || !currentUserId) return;
    let active = true;
    queueMicrotask(async () => {
      await loadOwnContributionCounts();
      if (!active) return;
    });
    return () => {
      active = false;
    };
  }, [currentUserId, isMember, isReady, loadOwnContributionCounts]);

  const loadMemberCollections = useCallback(async (userId, localFavorites) => {
    const { data, error } = await supabase.from("member_favorites").select("favorite_id, created_at").eq("user_id", userId).order("created_at", { ascending: false });
    const localIds = normalizeFavoriteIds(localFavorites);
    if (error) {
      setSyncWarning("Cloud sync unavailable. Using local data.");
      setFavorites(localIds);
      setAdded(buildLocalAddedEntries(localIds));
      return localIds;
    }
    const remoteIds = buildFavoriteIdsFromRows(data || []);
    const remoteAdded = buildAddedEntriesFromFavoriteRows(data || []);
    const missingFavorites = computeMissingFavorites({ localFavoriteIds: localIds, remoteFavoriteIds: remoteIds });
    if (missingFavorites.length) {
      const { error: syncError } = await supabase.from("member_favorites").insert(missingFavorites.map((id) => ({ user_id: userId, favorite_id: id })));
      if (syncError) setSyncWarning("Some favorites could not be synced. Your local saves are still available.");
    }
    const merged = mergeFavoriteIds(remoteIds, localIds);
    const addedEntries = [...remoteAdded, ...buildLocalAddedEntries(missingFavorites)];
    setFavorites(merged);
    setAdded(addedEntries);
    writeLocalJson(FAVORITES_STORAGE_KEY, merged);
    writeLocalJson(ADDED_STORAGE_KEY, addedEntries);
    return merged;
  }, [setAdded, setFavorites, setSyncWarning]);

  const loadAtlasData = useCallback(async (favoriteIds = []) => {
    const owner = user?.id;
    setIsAtlasLoading(true);
    setAtlasLoadError("");
    try {
      const result = await fetchFavoriteItems(favoriteIds);
      if (calendarOwnerRef.current !== owner) return;
      setPlaces(result.places);
      setEvents(result.events);
      setAtlasDataOwner(owner || "");
      if (result.error) setAtlasLoadError("Some saved items could not be loaded. Please try again.");
    } catch {
      if (calendarOwnerRef.current === owner) setAtlasLoadError("Your saved items could not be loaded. Please try again.");
    } finally {
      if (calendarOwnerRef.current === owner) setIsAtlasLoading(false);
    }
  }, [setAtlasLoadError, setEvents, setIsAtlasLoading, setPlaces, user?.id]);

  const blocked = useMemo(() => {
    return buildBlockedLookup(blockedItems);
  }, [blockedItems]);

  useEffect(() => {
    let active = true;

    queueMicrotask(async () => {
      const synced = await syncBlockedItemsFromCloud();
      if (active) {
        setBlockedItems(synced.blockedItems || []);
      }
    });

    return () => {
      active = false;
    };
  }, [setBlockedItems]);

  useEffect(() => {
    return subscribeBlockedItems((items) => {
      setBlockedItems(items || []);
    });
  }, [setBlockedItems]);

  useEffect(() => {
    if (isAuthLoading) return;
    let active = true;

    queueMicrotask(async () => {
      if (!active) return;
      setSyncWarning("");
      if (!isMember) {
        localStorage.removeItem("qa_redirect");
        writeLocalValue("qa_post_login_target", "/");
        router.replace("/?join=true");
        setIsReady(true);
        return;
      }

      const fallbackName =
        localStorage.getItem("qa_member_name") ||
        localStorage.getItem("qa_name") ||
        "";
      const storedFavorites = readLocalJson(FAVORITES_STORAGE_KEY, []);
      localStorage.removeItem("qa_trip_plans");
      localStorage.removeItem("qa_member_checkins");
      const storedProfile = selectStoredProfile({
        memberProfile,
        fallbackProfile: getMemberProfile(),
      });

      setMemberName(authMemberName || fallbackName);
      setProfileForm(
        buildProfileFormState({
          storedProfile,
          authMemberName,
          fallbackName,
        })
      );
      let loadedFavoriteIds = storedFavorites;
      if (user?.id) {
        loadedFavoriteIds = await loadMemberCollections(user.id, storedFavorites);
      } else {
        setFavorites((storedFavorites || []).map((item) => String(item)));
        setAdded(readLocalJson(ADDED_STORAGE_KEY, []));
      }

      setIsReady(true);
      queueMicrotask(async () => {
        await loadAtlasData(loadedFavoriteIds);
      });
    });
    return () => {
      active = false;
    };
  }, [authMemberName, isAuthLoading, isMember, loadAtlasData, loadMemberCollections, memberProfile, router, setAdded, setFavorites, setIsReady, setMemberName, setProfileForm, setSyncWarning, user?.id]);

  useEffect(() => {
    if (!isReady || !isMember || !user?.id) return;
    let active = true;

    queueMicrotask(async () => {
      const { data, error } = await supabase
        .from("qa_member_leaderboard")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;
      if (error || !data) {
        setMemberRank(null);
        return;
      }
      setMemberRank(data);
    });

    return () => {
      active = false;
    };
  }, [isReady, isMember, setMemberRank, user?.id]);

  const loadTrustNetwork = useCallback(async () => {
    if (!isMember || !user?.id) return;
    setNetworkLoading(true);
    setNetworkWarning("");

    const leaderboardWithAvatarPromise = supabase
      .from("qa_member_leaderboard")
      .select("user_id, display_name, title, rank, avatar_url, avatar_path")
      .order("rank", { ascending: true })
      .limit(80);
    const [leaderboardResRaw, followingRes, feedRes] = await Promise.all([
      leaderboardWithAvatarPromise,
      supabase
        .from("member_following")
        .select("followed_user_id")
        .eq("follower_user_id", user.id),
      supabase.rpc("qa_following_feed_favorites", { feed_limit: 40 }),
    ]);
    let leaderboardRes = leaderboardResRaw;
    if (leaderboardResRaw.error && isAvatarColumnMissingError(leaderboardResRaw.error)) {
      leaderboardRes = await supabase
        .from("qa_member_leaderboard")
        .select("user_id, display_name, title, rank")
        .order("rank", { ascending: true })
        .limit(80);
    }

    const missingTable = hasTrustNetworkMissingTables({
      followingError: followingRes.error,
      feedError: feedRes.error,
      isMissingTableError,
    });

    if (missingTable) {
      setNetworkMembers([]);
      setFollowingUserIds([]);
      setFollowingFeedRows([]);
      setNetworkWarning("Friends network not enabled yet. Run the latest Supabase SQL.");
      setNetworkLoading(false);
      return;
    }

    if (leaderboardRes.error || followingRes.error || feedRes.error) {
      setNetworkWarning("Could not sync trusted members right now.");
      setNetworkLoading(false);
      return;
    }

    const trustNetworkRows = normalizeTrustNetworkRows({
      leaderboardRows: leaderboardRes.data,
      followingRows: followingRes.data,
      feedRows: feedRes.data,
    });

    const followedTargetIds = normalizeFollowingTargetIds(trustNetworkRows.followingUserIds);
    let followedProfileRows = [];
    if (followedTargetIds.length > 0) {
      let followedProfilesRes = await supabase
        .from("member_profiles")
        .select("user_id, display_name, avatar_url, avatar_path")
        .in("user_id", followedTargetIds);

      if (followedProfilesRes.error && isAvatarColumnMissingError(followedProfilesRes.error)) {
        followedProfilesRes = await supabase
          .from("member_profiles")
          .select("user_id, display_name, avatar_path")
          .in("user_id", followedTargetIds);
      }

      if (!followedProfilesRes.error) {
        followedProfileRows = Array.isArray(followedProfilesRes.data) ? followedProfilesRes.data : [];
      }
    }

    const mergedMembers = mergeTrustMembersWithProfileRows({
      leaderboardMembers: trustNetworkRows.members,
      followedProfileRows,
    });

    setNetworkMembers(mergedMembers);
    setFollowingUserIds(trustNetworkRows.followingUserIds);
    setFollowingFeedRows(trustNetworkRows.feedRows);
    setNetworkLoading(false);
  }, [isMember, setFollowingFeedRows, setFollowingUserIds, setNetworkLoading, setNetworkMembers, setNetworkWarning, user]);

  useEffect(() => {
    if (!isReady || !isMember || !user?.id) return;
    let timeoutId = null;
    let cancelled = false;

    const run = () => {
      queueMicrotask(async () => {
        if (cancelled) return;
        await loadTrustNetwork();
      });
    };

    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(run, { timeout: 1800 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
        if (timeoutId) window.clearTimeout(timeoutId);
      };
    }

    timeoutId = window.setTimeout(run, 900);
    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [isReady, isMember, loadTrustNetwork, user?.id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(FAVORITES_PROFILE_EXTRAS_STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      queueMicrotask(() => {
        setProfileExtras(sanitizeProfileExtras(parsed));
      });
    } catch {
      // Ignore malformed local profile extras payload.
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(FAVORITES_PROFILE_MEMORIES_STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        queueMicrotask(() => {
          setProfileMemories(parsed.slice(0, 5));
        });
      }
    } catch {
      // Ignore malformed local memory payload.
    }
  }, []);

  useEffect(() => {
    if (!isReady || !isMember || !user?.id) return;
    let cancelled = false;
    queueMicrotask(async () => {
      const { data, error } = await supabase
        .from("qa_member_profile_memories")
        .select("id,user_id,image_url,storage_path,created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);
      if (cancelled) return;
      if (error) {
        if (!isProfileMemoriesTableMissingError(error)) {
          showToast("Could not sync memories from cloud. Using local data.", { tone: "info", duration: 2400 });
        }
        return;
      }
      const normalized = (await Promise.all((data || []).slice(0, 5).map(async row => ({ id: String(row.id), url: await privateAvatar(row.storage_path), storagePath: String(row.storage_path || ""), createdAt: String(row.created_at || "") })))).filter(row => row.url);
      setProfileMemories(normalized);
      writeLocalJson(FAVORITES_PROFILE_MEMORIES_STORAGE_KEY, normalized);
    });
    return () => {
      cancelled = true;
    };
  }, [isMember, isReady, showToast, user?.id]);

  useEffect(() => {
    let cancelled = false;

    if (isAuthLoading || !isMember) {
      queueMicrotask(() => {
        setViewedProfileMemories([]);
        setViewedProfileMemoriesLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    if (!isViewingAnotherMember || !viewedMemberId) {
      queueMicrotask(() => {
        setViewedProfileMemories([]);
        setViewedProfileMemoriesLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    queueMicrotask(() => {
      setViewedProfileMemoriesLoading(true);
    });
    queueMicrotask(async () => {
      const { data, error } = await supabase
        .from("qa_member_profile_memories")
        .select("id,user_id,image_url,storage_path,created_at")
        .eq("user_id", viewedMemberId)
        .order("created_at", { ascending: false })
        .limit(5);

      if (cancelled) return;
      if (error) {
        setViewedProfileMemories([]);
        setViewedProfileMemoriesLoading(false);
        return;
      }
      const normalized = (await Promise.all((data || []).slice(0, 5).map(async row => ({ id: String(row.id), url: await privateAvatar(row.storage_path), storagePath: String(row.storage_path || ""), createdAt: String(row.created_at || "") })))).filter(row => row.url);
      setViewedProfileMemories(normalized);
      setViewedProfileMemoriesLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthLoading, isMember, isViewingAnotherMember, viewedMemberId, user?.id]);

  useEffect(() => {
    let cancelled = false;
    const targetUserId = isViewingAnotherMember ? viewedMemberId : String(user?.id || "");

    if (!isReady || !isMember || !targetUserId) {
      queueMicrotask(() => {
        setProfileStories([]);
        setViewedProfileStories([]);
        setProfileStoriesLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    queueMicrotask(() => {
      setProfileStoriesLoading(true);
    });

    queueMicrotask(async () => {
      const { data, error } = await supabase
        .from("community_stories")
        .select("id,user_id,title,city,author,category,excerpt,body,created_at")
        .eq("user_id", targetUserId)
        .order("created_at", { ascending: false })
        .limit(6);

      if (cancelled) return;

      if (error) {
        const localStories = readLocalJson("qa_community_stories", [])
          .map(mapProfileStoryRow)
          .filter((story) => {
            if (isViewingAnotherMember) return false;
            const nameKey = String(story.author || "").trim().toLowerCase();
            const myNameKey = String(memberProfile?.displayName || authMemberName || memberName || "").trim().toLowerCase();
            return nameKey && myNameKey && nameKey === myNameKey;
          })
          .slice(0, 6);
        if (isViewingAnotherMember) {
          setViewedProfileStories([]);
        } else {
          setProfileStories(localStories);
        }
        setProfileStoriesLoading(false);
        return;
      }

      const normalized = (Array.isArray(data) ? data : [])
        .map(mapProfileStoryRow)
        .filter((story) => story.id && story.title)
        .slice(0, 6);

      if (isViewingAnotherMember) {
        setViewedProfileStories(normalized);
      } else {
        setProfileStories(normalized);
      }
      setProfileStoriesLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [
    authMemberName,
    isMember,
    isReady,
    isViewingAnotherMember,
    memberName,
    memberProfile?.displayName,
    user?.id,
    viewedMemberId,
  ]);

  useEffect(() => {
    let cancelled = false;
    if (!isReady || !isMember || !isViewingAnotherMember || !viewedMemberId) {
      queueMicrotask(() => {
        setViewedProfileFriends([]);
        setViewedProfileFriendsLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    queueMicrotask(() => {
      setViewedProfileFriendsLoading(true);
    });

    queueMicrotask(async () => {
      const { data, error } = await supabase
        .from("member_following")
        .select("follower_user_id,followed_user_id,created_at")
        .or(`follower_user_id.eq.${viewedMemberId},followed_user_id.eq.${viewedMemberId}`)
        .limit(12);

      if (cancelled) return;
      if (error) {
        setViewedProfileFriends([]);
        setViewedProfileFriendsLoading(false);
        return;
      }

      const friendIds = [
        ...new Set(
          (Array.isArray(data) ? data : [])
            .map((row) => {
              const follower = String(row?.follower_user_id || "");
              const followed = String(row?.followed_user_id || "");
              return follower === viewedMemberId ? followed : follower;
            })
            .filter((id) => id && id !== viewedMemberId)
        ),
      ].slice(0, 8);

      if (friendIds.length === 0) {
        setViewedProfileFriends([]);
        setViewedProfileFriendsLoading(false);
        return;
      }

      let profilesRes = await supabase
        .from("member_profiles")
        .select("user_id,display_name,home_city,avatar_url,avatar_path")
        .in("user_id", friendIds);

      if (profilesRes.error && isAvatarColumnMissingError(profilesRes.error)) {
        profilesRes = await supabase
          .from("member_profiles")
          .select("user_id,display_name,home_city,avatar_path")
          .in("user_id", friendIds);
      }

      if (cancelled) return;

      const profileRows = profilesRes.error || !Array.isArray(profilesRes.data) ? [] : profilesRes.data;
      const mapped = friendIds.map((id) => {
        const profile = profileRows.find((row) => String(row?.user_id || "") === id) || {};
        return {
          userId: id,
          displayName: String(profile?.display_name || "Member").trim() || "Member",
          homeCity: String(profile?.home_city || "").trim(),
          avatarUrl: resolveAvatarUrlFromRow(profile),
        };
      });
      setViewedProfileFriends(mapped);
      setViewedProfileFriendsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [isMember, isReady, isViewingAnotherMember, viewedMemberId]);

  useEffect(() => {
    const remoteExtras = sanitizeProfileExtras({
      about: memberProfile?.about,
      visibility: memberProfile?.visibility,
      birthday: memberProfile?.birthday,
      vibe: memberProfile?.vibe,
      phone: memberProfile?.phone,
      contactEmail: memberProfile?.contactEmail,
    });
    queueMicrotask(() => {
      setProfileExtras((current) => {
        const next = {
          about: remoteExtras.about || current.about || "",
          visibility: remoteExtras.visibility || current.visibility || "members",
          birthday: remoteExtras.birthday || current.birthday || "",
          vibe: remoteExtras.vibe || current.vibe || "",
          phone: remoteExtras.phone || current.phone || "",
          contactEmail: remoteExtras.contactEmail || current.contactEmail || "",
        };
        return next;
      });
    });
  }, [
    memberProfile?.about,
    memberProfile?.visibility,
    memberProfile?.birthday,
    memberProfile?.vibe,
    memberProfile?.phone,
    memberProfile?.contactEmail,
  ]);

  useEffect(() => {
    const remoteAvatar = String(memberProfile?.avatarUrl || "").trim();
    queueMicrotask(() => {
      setProfileAvatarDataUrl(remoteAvatar || "");
    });
  }, [memberProfile?.avatarUrl]);

  useEffect(() => {
    queueMicrotask(() => {
      setProfileAvatarLoadFailed(false);
    });
  }, [profileAvatarDataUrl, viewedProfile?.avatarUrl]);

  const favoriteIdSet = useMemo(
    () => new Set((favorites || []).map((item) => String(item))),
    [favorites]
  );

  const savedPlaces = useMemo(() => {
    return computeSavedPlaces({
      places,
      favoriteIdSet,
      blockedPlaceIds: blocked.places,
    });
  }, [blocked.places, favoriteIdSet, places]);

  const savedEvents = useMemo(() => {
    return computeSavedEvents({
      events,
      favoriteIdSet,
      blockedEventIds: blocked.events,
    });
  }, [blocked.events, events, favoriteIdSet]);
  const calendarEvents = useMemo(() => {
    return [...savedEvents]
      .map((event) => {
        const parsed = new Date(event?.date || "");
        return {
          ...event,
          calendarDate: parsed,
          calendarTime: parsed.getTime(),
        };
      })
      .filter((event) => Number.isFinite(event.calendarTime))
      .sort((a, b) => a.calendarTime - b.calendarTime);
  }, [savedEvents]);
  const goingEventCount = useMemo(
    () => calendarEvents.filter((event) => calendarGoingByEventId?.[String(event.id || "")]).length,
    [calendarEvents, calendarGoingByEventId]
  );
  useEffect(() => {
    if (activeProfileTab !== "calendar") return;
    const timer = window.setInterval(() => setNowTs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, [activeProfileTab, setNowTs]);
  const todayDateKey = useMemo(() => {
    const referenceTs = Number(nowTs || 0);
    return new Date(referenceTs).toISOString().slice(0, 10);
  }, [nowTs]);
  const todayCalendarEvents = useMemo(
    () =>
      calendarEvents.filter((event) => {
        const eventDateKey = event.calendarDate.toISOString().slice(0, 10);
        return eventDateKey === todayDateKey;
      }),
    [calendarEvents, todayDateKey]
  );

  const personalCalendarEntries = useMemo(() => {
    return (personalCalendarItems || [])
      .map((item) => ({
        id: item.id,
        sourceId: item.id,
        kind: "personal",
        title: item.title,
        city: item.city,
        dateKey: item.date,
        time: item.time,
        type: item.type,
        notes: item.notes,
        reminderMode: item.reminderMode,
        raw: item,
      }))
      .filter((item) => item.dateKey);
  }, [personalCalendarItems]);
  const unifiedCalendarEntries = useMemo(() => {
    const eventEntries = calendarEvents.map((event) => ({
      id: `event-${String(event.id || event.name || event.date)}`,
      sourceId: String(event.id || ""),
      kind: "event",
      title: event.name || "Saved event",
      city: event.city || "",
      dateKey: event.calendarDate.toISOString().slice(0, 10),
      time: String(event.time || event.start_time || "").slice(0, 5),
      reminderMode: String(calendarReminderByEventId?.[String(event.id || "")] || "off"),
      status: calendarGoingByEventId?.[String(event.id || "")] ? "going" : "saved",
      raw: event,
    }));
    return [...eventEntries, ...personalCalendarEntries].sort((a, b) => {
      const dateCompare = String(a.dateKey || "").localeCompare(String(b.dateKey || ""));
      if (dateCompare !== 0) return dateCompare;
      return String(a.time || "99:99").localeCompare(String(b.time || "99:99"));
    });
  }, [calendarEvents, calendarGoingByEventId, calendarReminderByEventId, personalCalendarEntries]);
  const calendarEntriesByDate = useMemo(() => {
    const lookup = new Map();
    unifiedCalendarEntries.forEach((entry) => {
      const key = String(entry.dateKey || "");
      if (!key) return;
      if (!lookup.has(key)) lookup.set(key, []);
      lookup.get(key).push(entry);
    });
    return lookup;
  }, [unifiedCalendarEntries]);
  const calendarMonthCells = useMemo(
    () => buildCalendarMonthCells(calendarMonthKey),
    [calendarMonthKey]
  );
  const selectedCalendarEntries = useMemo(
    () => calendarEntriesByDate.get(selectedCalendarDateKey) || [],
    [calendarEntriesByDate, selectedCalendarDateKey]
  );

  const calendarAgendaGroups = useMemo(() => {
    const groups = new Map();
    unifiedCalendarEntries
      .filter((entry) => String(entry.dateKey || "") >= todayDateKey)
      .forEach((entry) => {
        if (!groups.has(entry.dateKey)) groups.set(entry.dateKey, []);
        groups.get(entry.dateKey).push(entry);
      });
    return Array.from(groups, ([dateKey, entries]) => ({ dateKey, entries })).slice(0, 16);
  }, [todayDateKey, unifiedCalendarEntries]);
  const calendarDateStrip = useMemo(() => {
    const today = new Date(`${todayDateKey}T12:00:00`);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() + index);
      return {
        dateKey: formatCalendarDateKey(date),
        weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
        day: date.getDate(),
      };
    });
  }, [todayDateKey]);

  const totalPlaces = savedPlaces.length;
  const totalEvents = savedEvents.length;

  const cityLabelLookup = useMemo(() => {
    return buildCityLabelLookup({
      cityConfig,
      places,
      events,
      normalizeCityKey,
      formatCityLabel,
    });
  }, [events, places]);

  const allCities = useMemo(
    () => computeAllCities({ savedPlaces, savedEvents, normalizeCityKey, cityLabelLookup, formatCityLabel }),
    [cityLabelLookup, savedEvents, savedPlaces]
  );
  const totalCities = allCities.length;

  const { topVibe } = useMemo(
    () => computeTopVibe({ savedPlaces, resolvePrimaryVibeKey, resolvePrimaryVibeLabel }),
    [savedPlaces]
  );
  const recentSaves = useMemo(
    () => computeRecentSaves({ added, events, places }),
    [added, events, places]
  );

  const followingIdSet = useMemo(
    () => new Set((followingUserIds || []).map((id) => String(id))),
    [followingUserIds]
  );
  const followingProfiles = useMemo(() => {
    if (activeProfileTab !== "about") return [];
    return computeFollowingProfiles({
      followingUserIds,
      followingFeedRows,
      networkMembers,
    });
  }, [activeProfileTab, followingFeedRows, followingUserIds, networkMembers]);

  const saveAboutProfile = async (event) => {
    event.preventDefault();
    const sanitizedExtras = sanitizeProfileExtras(profileExtras);
    const result = await updateMemberProfile({
      ...profileForm,
      ...sanitizedExtras,
    });
    setProfileExtras(sanitizedExtras);
    writeLocalJson(FAVORITES_PROFILE_EXTRAS_STORAGE_KEY, sanitizedExtras);
    if (result?.ok) {
      showToast("Profile updated.", { tone: "ok", duration: 2200 });
    } else {
      showToast("Profile saved locally. Cloud sync unavailable.", { tone: "info", duration: 2400 });
    }
    setIsEditingAbout(false);
    setIsEditingProfile(false);
  };

  const openAvatarEditor = () => {
    avatarFileInputRef.current?.click();
  };
  const openMemoriesEditor = () => {
    if (isReadOnlyPublicProfileView) return;
    memoryFileInputRef.current?.click();
  };

  const onProfileAvatarSelected = async (event) => {
    const file = event?.target?.files?.[0];
    if (!file) return;
    if (!String(file.type || "").startsWith("image/")) {
      showToast("Please choose an image file.", { tone: "warn", duration: 2200 });
      return;
    }
    if (Number(file.size || 0) > 5 * 1024 * 1024) {
      showToast("Image is too large. Max 5MB.", { tone: "warn", duration: 2200 });
      return;
    }
    if (typeof updateMemberAvatar !== "function") {
      showToast("Avatar upload is unavailable.", { tone: "warn", duration: 2200 });
      return;
    }

    const result = await updateMemberAvatar(file);
    if (!result?.ok) {
      showToast("Could not update image right now. Try again.", { tone: "warn", duration: 2200 });
      return;
    }

    const syncedAvatar = String(result?.avatarUrl || "").trim();
    if (syncedAvatar) {
      setProfileAvatarDataUrl(syncedAvatar);
    }
    showToast("Profile image updated.", { tone: "ok", duration: 1800 });
  };

  const onProfileMemoriesSelected = async (event) => {
    if (isReadOnlyPublicProfileView) return;
    const files = Array.from(event?.target?.files || []).filter((file) =>
      String(file?.type || "").startsWith("image/")
    );
    if (!user?.id) {
      showToast("Join as member to upload memories.", { tone: "info", duration: 2200 });
      return;
    }
    if (files.length === 0) {
      showToast("Choose at least one image.", { tone: "warn", duration: 1800 });
      return;
    }
    if ((profileMemories?.length || 0) >= 5) {
      showToast("Memory limit reached (5).", { tone: "warn", duration: 1800 });
      return;
    }
    const allowedCount = Math.max(0, 5 - (profileMemories?.length || 0));
    const uploadBatch = files.slice(0, allowedCount);
    const nextItems = [...(profileMemories || [])];
    const insertedRows = [];

    for (let idx = 0; idx < uploadBatch.length; idx += 1) {
      let file;
      try { file = await prepareMemberImage(uploadBatch[idx]); } catch { continue; }
      const mime = String(file.type || "").toLowerCase();
      const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : mime.includes("gif") ? "gif" : "jpg";
      const path = `${String(user.id)}/memories/${crypto.randomUUID()}.${ext}`;
      const uploadRes = await supabase.storage
        .from(MEMBER_AVATAR_BUCKET)
        .upload(path, file, {
          upsert: false,
          cacheControl: "0",
          contentType: file.type || "image/jpeg",
        });
      if (uploadRes.error) continue;
      const publicUrl = await privateAvatar(path);
      if (!publicUrl) continue;
      const createdAtIso = new Date().toISOString();
      const localEntry = {
        id: `memory-local-${Date.now()}-${idx}`,
        url: publicUrl,
        storagePath: path,
        createdAt: createdAtIso,
      };
      nextItems.push(localEntry);
      insertedRows.push({
        user_id: user.id,
        image_url: "",
        storage_path: path,
        created_at: createdAtIso,
      });
    }

    if (insertedRows.length > 0) {
      const { error } = await supabase.from("qa_member_profile_memories").insert(insertedRows);
      if (error && !isProfileMemoriesTableMissingError(error)) {
        showToast("Memories uploaded, but cloud list sync failed.", { tone: "info", duration: 2200 });
      }
    }

    const { data: cloudRows, error: loadCloudError } = await supabase
      .from("qa_member_profile_memories")
      .select("id,user_id,image_url,storage_path,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);

    const limited = !loadCloudError && Array.isArray(cloudRows)
      ? (await Promise.all(cloudRows
          .map(async (row) => ({
            id: String(row?.id || ""),
            url: await privateAvatar(row?.storage_path),
            storagePath: String(row?.storage_path || "").trim(),
            createdAt: String(row?.created_at || ""),
          }))))
          .filter((row) => row.id && row.url)
          .slice(0, 5)
      : nextItems.slice(0, 5);

    setProfileMemories(limited);
    writeLocalJson(FAVORITES_PROFILE_MEMORIES_STORAGE_KEY, limited);
    if (event?.target) {
      event.target.value = "";
    }
    showToast("Memories updated.", { tone: "ok", duration: 1800 });
  };

  const removeProfileMemory = (memoryId) => {
    if (isReadOnlyPublicProfileView) return;
    const target = (profileMemories || []).find((item) => String(item?.id) === String(memoryId));
    const next = (profileMemories || []).filter((item) => String(item?.id) !== String(memoryId));
    setProfileMemories(next);
    writeLocalJson(FAVORITES_PROFILE_MEMORIES_STORAGE_KEY, next);
    queueMicrotask(async () => {
      if (!user?.id || !target) return;
      const idValue = String(target.id || "").trim();
      if (idValue && !idValue.startsWith("memory-local-")) {
        await supabase
          .from("qa_member_profile_memories")
          .delete()
          .eq("id", idValue)
          .eq("user_id", user.id);
      } else if (String(target.storagePath || "").trim()) {
        await supabase
          .from("qa_member_profile_memories")
          .delete()
          .eq("user_id", user.id)
          .eq("storage_path", String(target.storagePath || "").trim());
      }
    });
  };

  const publishProfileStory = async (event) => {
    event.preventDefault();
    const title = String(profileStoryForm.title || "").trim();
    const city = String(profileStoryForm.city || profileForm.homeCity || memberProfile?.homeCity || "").trim();
    const body = String(profileStoryForm.body || "").trim();
    if (!title || !body) {
      showToast("Add a title and story before publishing.", { tone: "warn", duration: 2200 });
      return;
    }

    const excerpt = String(profileStoryForm.excerpt || body.slice(0, 140)).trim();
    const fallbackItem = mapProfileStoryRow({
      id: createProfileClientId("story-local"),
      user_id: user?.id || "",
      title,
      city,
      author: memberProfile?.displayName || authMemberName || memberName || "Member",
      category: profileStoryForm.category || "Profile",
      excerpt,
      body,
      created_at: new Date().toISOString(),
    });

    let syncedItem = null;
    let insertError = null;

    if (user?.id) {
      const payload = {
        user_id: user.id,
        title,
        city,
        author: memberProfile?.displayName || authMemberName || memberName || "Member",
        category: profileStoryForm.category || "Profile",
        excerpt,
        body,
      };
      let res = await supabase.from("community_stories").insert([payload]).select("*").single();

      if (res.error && isProfileStoryUserIdMissingError(res.error)) {
        const legacyPayload = { ...payload };
        delete legacyPayload.user_id;
        res = await supabase.from("community_stories").insert([legacyPayload]).select("*").single();
      }

      insertError = res.error || null;
      if (!res.error && res.data) {
        syncedItem = mapProfileStoryRow(res.data);
      }
    }

    const item = syncedItem || fallbackItem;
    setProfileStories((current) => [item, ...(current || [])].slice(0, 6));
    const localStories = readLocalJson("qa_community_stories", []);
    writeLocalJson("qa_community_stories", [item, ...localStories].slice(0, 80));
    setProfileStoryForm({ title: "", city: "", category: "Profile", excerpt: "", body: "" });
    setShowProfileStoryForm(false);
    showToast(insertError ? "Story saved locally. Cloud sync unavailable." : "Story added to your profile.", {
      tone: insertError ? "info" : "ok",
      duration: 2300,
    });
    queueMicrotask(() => {
      loadOwnContributionCounts();
    });
  };

  const greeting = resolveGreetingByHour();
  const displayName = resolveMemberDisplayName(memberName);
  const viewedDisplayName = String(viewedProfile?.displayName || viewedMemberNameParam || "Member").trim() || "Member";
  const effectiveDisplayName = isViewingAnotherMember ? viewedDisplayName : displayName;
  const effectivePronouns = isViewingAnotherMember ? String(viewedProfile?.pronouns || "") : String(memberProfile?.pronouns || "");
  const effectiveHomeCity = isViewingAnotherMember ? String(viewedProfile?.homeCity || "") : String(memberProfile?.homeCity || "");
  const effectiveResidentCountry = isViewingAnotherMember ? String(viewedProfile?.residentCountry || "") : String(memberProfile?.residentCountry || "");
  const effectiveAbout = isViewingAnotherMember
    ? String(viewedProfile?.about || "").trim()
    : String(profileExtras.about || "").trim();
  const effectiveVibe = isViewingAnotherMember
    ? String(viewedProfile?.vibe || "").trim()
    : String(profileExtras.vibe || "").trim();
  const viewedTargetUserId = isViewingAnotherMember ? String(viewedProfile?.userId || viewedMemberId).trim() : "";
  const isReadOnlyPublicProfileView = isViewingAnotherMember;
  const isViewedProfileFollowed = Boolean(
    isViewingAnotherMember && viewedTargetUserId && followingIdSet.has(viewedTargetUserId)
  );
  const activeMemberRank = isViewingAnotherMember ? viewedMemberRank : memberRank;
  const activeContributionCounts = isViewingAnotherMember ? viewedContributionCounts : ownContributionCounts;
  const memberTitleMeta = getMemberTitleMeta(activeMemberRank?.title || "");
  const profileVibeChips = useMemo(
    () => resolveProfileVibeChips(effectiveVibe, topVibe),
    [effectiveVibe, topVibe]
  );
  const profileAboutMe = effectiveAbout;
  const atlasCommunityPosts = Number(activeContributionCounts?.total || 0);
  const atlasPlacesAdded = Number(activeMemberRank?.places_added || 0);
  const atlasEventsAdded = Number(activeMemberRank?.events_added || 0);
  const atlasReviewsWritten = Number(activeMemberRank?.reviews_written || 0);
  const atlasCredScore = atlasCommunityPosts + atlasPlacesAdded + atlasEventsAdded + atlasReviewsWritten;
  const atlasSignalScore = Number(activeMemberRank?.score || 0);
  const atlasCredLevel =
    activeMemberRank?.title ||
    (atlasCredScore >= 60
      ? "Icon"
      : atlasCredScore >= 30
        ? "Connector"
        : atlasCredScore >= 12
          ? "Curator"
          : "Scout");
  const topContributionLabel = useMemo(() => {
    const items = [
      { label: "Places", value: atlasPlacesAdded },
      { label: "Events", value: atlasEventsAdded },
      { label: "Reviews", value: atlasReviewsWritten },
      { label: "Posts", value: atlasCommunityPosts },
    ].filter((item) => item.value > 0);

    if (!items.length) return "No credited activity yet";
    const top = items.sort((a, b) => b.value - a.value)[0];
    return `${top.value} ${top.label.toLowerCase()}`;
  }, [atlasCommunityPosts, atlasEventsAdded, atlasPlacesAdded, atlasReviewsWritten]);
  const atlasCredBadges = useMemo(() => {
    const badges = [];
    if (atlasPlacesAdded >= 1) badges.push("Venue Scout");
    if (atlasEventsAdded >= 1) badges.push("Event Finder");
    if (atlasReviewsWritten >= 1) badges.push("Review Voice");
    if ((activeContributionCounts?.stories || 0) >= 1) badges.push("Story Starter");
    if ((activeContributionCounts?.guides || 0) >= 1) badges.push("Guide Builder");
    if ((activeContributionCounts?.ideas || 0) >= 2) badges.push("Idea Engine");
    if ((activeContributionCounts?.topics || 0) >= 2) badges.push("Conversation Driver");
    if (Number.isFinite(Number(activeMemberRank?.rank)) && Number(activeMemberRank.rank) <= 50) {
      badges.push("Top 50 Contributor");
    }
    if (badges.length === 0) badges.push("Rising Voice");
    return badges.slice(0, 6);
  }, [activeContributionCounts, activeMemberRank, atlasEventsAdded, atlasPlacesAdded, atlasReviewsWritten]);
  const profileVisibilityLabel = t("privacy.personalAtlas", "Private Atlas");
  const profileLocationLabel =
    effectiveHomeCity || effectiveResidentCountry
      ? [effectiveHomeCity, effectiveResidentCountry].filter(Boolean).join(", ")
      : t("favorites.locationNotSet", "Location not set");
  const activeJoinedAt = isViewingAnotherMember
    ? String(viewedProfile?.createdAt || "").trim()
    : String(user?.created_at || memberProfile?.createdAt || "").trim();
  const joinedSinceLabel = useMemo(() => {
    const raw = String(activeJoinedAt || "").trim();
    if (!raw) return t("favorites.joinedRecently", "Joined recently");
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return t("favorites.joinedRecently", "Joined recently");
    return t("favorites.joined", "Joined {date}").replace("{date}", parsed.toLocaleDateString(locale === "es" ? "es" : locale === "de" ? "de-DE" : locale === "fr" ? "fr-FR" : "en-US", {
      year: "numeric",
      month: "short",
    }));
  }, [activeJoinedAt, locale, t]);
  const publicHighlights = useMemo(() => {
    return [
      { label: t("favorites.topContribution", "Top contribution"), value: topContributionLabel },
      { label: t("favorites.currentLevel", "Current level"), value: atlasCredLevel },
      {
        label: t("favorites.joinedLabel", "Joined"),
        value: joinedSinceLabel,
      },
    ];
  }, [atlasCredLevel, joinedSinceLabel, t, topContributionLabel]);
  const displayInitials = useMemo(() => {
    const parts = String(effectiveDisplayName || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2);
    if (parts.length === 0) return "QA";
    return parts.map((part) => part.charAt(0).toUpperCase()).join("");
  }, [effectiveDisplayName]);
  const canEditOwnAvatar = !isReadOnlyPublicProfileView;
  const effectiveAvatarUrl = isReadOnlyPublicProfileView
    ? String(viewedProfile?.avatarUrl || "").trim()
    : String(profileAvatarDataUrl || "").trim();
  const effectiveProfileMemories = isReadOnlyPublicProfileView ? viewedProfileMemories : profileMemories;
  const effectiveProfileStories = isReadOnlyPublicProfileView ? viewedProfileStories : profileStories;
  const effectiveProfileFriends = isReadOnlyPublicProfileView
    ? viewedProfileFriends
    : (followingProfiles || []).map((profile) => ({
        userId: String(profile?.userId || profile?.user_id || "").trim(),
        displayName: String(profile?.displayName || profile?.display_name || "Member").trim() || "Member",
        homeCity: String(profile?.homeCity || profile?.home_city || "").trim(),
        avatarUrl: resolveAvatarUrlFromRow(profile) || String(profile?.avatarUrl || "").trim(),
      }));
  const profileCitySignals = useMemo(() => {
    const byCity = new Map();
    const ensure = (city) => {
      const key = String(city || "").trim();
      if (!key) return null;
      if (!byCity.has(key)) byCity.set(key, { city: key, saved: 0 });
      return byCity.get(key);
    };
    savedPlaces.forEach((place) => { const item = ensure(place.city); if (item) item.saved += 1; });

    return [...byCity.values()].sort((a, b) => b.saved - a.saved).slice(0, 3);
  }, [savedPlaces]);
  const shouldRenderAvatarImage = Boolean(effectiveAvatarUrl) && !profileAvatarLoadFailed;
  const profileTabs = useMemo(
    () =>
      isReadOnlyPublicProfileView
        ? [{ id: "about", label: t("favorites.profileHome", "Profile Home") }]
        : [
            { id: "about", label: atlasCopy.profile },
            { id: "calendar", label: atlasCopy.calendar },
            { id: "saved", label: atlasCopy.collections },
          ],
    [isReadOnlyPublicProfileView, t, atlasCopy]
  );
  useEffect(() => {
    queueMicrotask(() => {
      setActiveProfileTab(isReadOnlyPublicProfileView ? "about" : ["about", "saved", "calendar"].includes(viewedTab) ? viewedTab : "about");
    });
  }, [isReadOnlyPublicProfileView, viewedTab]);

  const isProfileAboutTab = activeProfileTab === "about";

  const isProfileCalendarTab = activeProfileTab === "calendar";

  const showCalendarSection = isProfileCalendarTab;

  const selectAtlasTab = useCallback((tab) => {
    if (!["saved", "calendar", "about"].includes(tab)) return;
    setActiveProfileTab(tab);
    setProfileRouteParams((current) => ({ ...current, tab }));
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const openMemberProfileFromFriend = useCallback((friend) => {
    const friendUserId = String(friend?.userId || friend?.user_id || "").trim();
    if (!friendUserId) return;
    const friendName = String(friend?.displayName || friend?.display_name || "Member").trim() || "Member";
    const nextRouteParams = {
      member: friendUserId,
      memberName: friendName,
      memberAvatar: String(friend?.avatarUrl || friend?.avatar_url || "").trim(),
      tab: "about",
    };
    setProfileRouteParams(nextRouteParams);
    setActiveProfileTab("about");
    const avatarParam = nextRouteParams.memberAvatar
      ? `&member_avatar=${encodeURIComponent(nextRouteParams.memberAvatar)}`
      : "";
    router.push(
      `/favorites?tab=about&member=${encodeURIComponent(friendUserId)}`
    );
    window.setTimeout(() => {
      favoritesControlsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  }, [router]);

  useEffect(() => {
    writeLocalJson(FAVORITES_CALENDAR_VIEW_STORAGE_KEY, calendarView);
  }, [calendarView]);

  useEffect(() => {
    const owner = user?.id;
    if (!owner) return;
    let active = true;
    void loadEventReminderModes({ client: supabase, userId: owner }).then((result) => {
      if (active && calendarOwnerRef.current === owner && !result.error) setCalendarReminderByEventId(result.modes);
    });
    return () => { active = false; };
  }, [user?.id, setCalendarReminderByEventId]);

  useEffect(() => {
    if (activeProfileTab !== "calendar") return;
    const todayWithReminder = todayCalendarEvents.filter((event) => {
      const mode = String(calendarReminderByEventId?.[String(event.id)] || "off");
      return mode === "day_of";
    });
    const todayPersonalReminders = personalCalendarItems.filter((item) => {
      return item.date === todayDateKey && item.reminderMode === "day_of";
    });
    const reminderCount = todayWithReminder.length + todayPersonalReminders.length;
    if (reminderCount === 0) return;
    const lastShownDay = String(
      readLocalJson(`${FAVORITES_CALENDAR_LAST_ALERT_DAY_STORAGE_KEY}:${user?.id || ""}`, "") || ""
    );
    if (lastShownDay === todayDateKey) return;
    showToast(
      `You have ${reminderCount} calendar reminder${
        reminderCount > 1 ? "s" : ""
      } today.`,
      { tone: "info", duration: 2800 }
    );
    writeLocalJson(`${FAVORITES_CALENDAR_LAST_ALERT_DAY_STORAGE_KEY}:${user?.id || ""}`, todayDateKey);
  }, [activeProfileTab, calendarReminderByEventId, personalCalendarItems, showToast, todayCalendarEvents, todayDateKey, user?.id]);

  const removeFavorite = async (favoriteId, label = "Item") => {
    const owner = user?.id;
    if (!owner) return false;
    const { error } = await supabase.from("member_favorites").delete().eq("user_id", owner).eq("favorite_id", String(favoriteId));
    if (error) { showToast(atlasCopy.syncError, { tone: "warn" }); return false; }
    if (String(favoriteId).startsWith("event-")) {
      const { error: reminderError } = await supabase.from("member_calendar_reminders").delete().eq("user_id", owner).eq("entry_client_id", String(favoriteId));
      if (reminderError) setSyncWarning(atlasCopy.syncError);
    }
    if (calendarOwnerRef.current !== owner) return true;
    const nextState = removeFavoriteLocalState({ favorites, added, favoriteId });
    setFavorites(nextState.favorites);
    setAdded(nextState.added);
    writeLocalJson(FAVORITES_STORAGE_KEY, nextState.favorites);
    writeLocalJson(ADDED_STORAGE_KEY, nextState.added);
    showActionFeedback(showToast, "favoriteRemoved", { label });
    return true;
  };

  const setCalendarReminderMode = useCallback(async (eventId, mode) => {
    const owner = user?.id;
    if (!owner || calendarReminderBusyRef.current) return;
    const event = calendarEvents.find((item) => String(item.id) === String(eventId));
    if (!event) return;
    calendarReminderBusyRef.current = true;
    setCalendarReminderBusy(true);
    try {
      const result = await saveEventReminder({ client: supabase, userId: owner, event, mode, going: Boolean(calendarGoingByEventId[String(eventId)]), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      if (calendarOwnerRef.current !== owner) return;
      if (result.cleared || !result.error) setCalendarReminderByEventId((current) => ({ ...current, [String(eventId)]: result.mode || "off" }));
      if (result.error) showToast(result.error.message === "reminder_time_passed" ? atlasCopy.reminderPast : atlasCopy.reminderError, { tone: "warn", duration: 3000 });
      else showToast(mode === "off" ? atlasCopy.reminderOff : atlasCopy.saved, { tone: "ok" });
      return result.error ? result.cleared ? "off" : null : result.mode;
    } catch { if (calendarOwnerRef.current === owner) showToast(atlasCopy.reminderError, { tone: "warn" }); }
    finally { calendarReminderBusyRef.current = false; if (calendarOwnerRef.current === owner) setCalendarReminderBusy(false); }
  }, [calendarEvents, calendarGoingByEventId, setCalendarReminderByEventId, showToast, user?.id, atlasCopy]);

  const toggleCalendarGoing = useCallback((eventId) => {
    const safeId = String(eventId || "").trim();
    if (!safeId) return;
    setCalendarGoingByEventId((current) => {
      const next = { ...(current || {}) };
      if (next[safeId]) delete next[safeId];
      else next[safeId] = true;
      return next;
    });
    const wasGoing = Boolean(calendarGoingByEventId?.[safeId]);
    showToast(wasGoing ? "Moved back to Saved." : "You’re going — lovely.", { tone: wasGoing ? "info" : "ok", duration: 1700 });
  }, [calendarGoingByEventId, setCalendarGoingByEventId, showToast]);

  const openCalendarEntryOnMap = useCallback((entry) => {
    if (!entry?.city) return;
    router.push(entry.kind === "event" ? citySelectionPath(entry.city, { eventId: entry.sourceId }) : cityPath(entry.city));
  }, [router]);

  const openCalendarDirections = useCallback((entry) => {
    const raw = entry?.raw || {};
    const lat = Number(raw.lat ?? raw.latitude);
    const lng = Number(raw.lng ?? raw.longitude ?? raw.lon);
    const destination = Number.isFinite(lat) && Number.isFinite(lng)
      ? `${lat},${lng}`
      : [raw.location || raw.address, entry?.city].filter(Boolean).join(", ");
    if (!destination) {
      showToast("Directions are unavailable until a location is added.", { tone: "info", duration: 1900 });
      return;
    }
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`, "_blank", "noopener,noreferrer");
  }, [showToast]);

  useEffect(() => {
    const owner = user?.id;
    if (!owner || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    let active = true;
    queueMicrotask(() => { if (active) setCalendarPushState("idle"); });
    void (async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) return;
      const { data, error } = await supabase.from("member_push_subscriptions").select("active,calendar_enabled").eq("user_id", owner).eq("endpoint", subscription.endpoint).maybeSingle();
      if (active && calendarOwnerRef.current === owner && !error) setCalendarPushState(data?.active && data?.calendar_enabled ? "enabled" : "idle");
    })().catch(() => {});
    return () => { active = false; };
  }, [user?.id]);

  const enableCalendarPush = useCallback(async () => {
    const owner = user?.id;
    if (!owner) return;
    const vapidPublicKey = String(process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY || "").trim();
    if (!vapidPublicKey) { showToast(atlasCopy.notificationsUnavailable, { tone: "info", duration: 3000 }); return; }
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { showToast(atlasCopy.notificationsUnsupported, { tone: "info", duration: 3000 }); return; }
    setCalendarPushState("loading");
    try {
      const permission = await Notification.requestPermission();
      if (calendarOwnerRef.current !== owner) return;
      if (permission !== "granted") { setCalendarPushState("denied"); showToast(atlasCopy.notificationsDenied, { tone: "info", duration: 3000 }); return; }
      const registration = await navigator.serviceWorker.getRegistration() || await navigator.serviceWorker.register("/sw.js");
      const ready = registration.active ? registration : await Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error("worker_timeout")), 10000))]);
      const subscription = await ready.pushManager.getSubscription() || await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidPublicKey(vapidPublicKey) });
      if (calendarOwnerRef.current !== owner) return;
      const json = subscription.toJSON();
      const { error } = await supabase.from("member_push_subscriptions").upsert({ user_id: owner, endpoint: subscription.endpoint, p256dh: String(json.keys?.p256dh || ""), auth_key: String(json.keys?.auth || ""), user_agent: navigator.userAgent, active: true, calendar_enabled: true, updated_at: new Date().toISOString() }, { onConflict: "user_id,endpoint" });
      if (error) throw error;
      if (calendarOwnerRef.current !== owner) return;
      setCalendarPushState("enabled");
      showToast(atlasCopy.notificationsOn, { tone: "ok" });
    } catch { if (calendarOwnerRef.current === owner) { setCalendarPushState("error"); showToast(atlasCopy.notificationsUnavailable, { tone: "warn", duration: 3000 }); } }
  }, [showToast, user?.id, atlasCopy]);

  const disableCalendarPush = useCallback(async () => {
    const owner = user?.id;
    if (!owner || !("serviceWorker" in navigator)) return;
    setCalendarPushState("loading");
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const { error } = await supabase.from("member_push_subscriptions").update({ calendar_enabled: false, updated_at: new Date().toISOString() }).eq("user_id", owner).eq("endpoint", subscription.endpoint);
        if (error) throw error;
      }
      if (calendarOwnerRef.current !== owner) return;
      setCalendarPushState("idle");
      showToast(atlasCopy.reminderOff, { tone: "info" });
    } catch { if (calendarOwnerRef.current === owner) { setCalendarPushState("error"); showToast(atlasCopy.reminderError, { tone: "warn" }); } }
  }, [user?.id, atlasCopy, showToast]);

  const importOlderCalendar = useCallback(() => {
    if (!window.confirm(atlasCopy.importCalendarConfirm)) return;
    const raw = readLocalJson(FAVORITES_PERSONAL_CALENDAR_STORAGE_KEY, []);
    const older = (Array.isArray(raw) ? raw : []).map(normalizePersonalCalendarItem).filter(Boolean);
    if (!older.length) { showToast(atlasCopy.importCalendarEmpty, { tone: "info" }); return; }
    setPersonalCalendarItems((current) => [...current, ...older.filter((entry) => !current.some((item) => item.id === entry.id))].slice(0, 160));
    showToast(atlasCopy.importCalendarDone);
  }, [atlasCopy, setPersonalCalendarItems, showToast]);

  const moveCalendarMonth = useCallback((offset) => {
    setCalendarMonthKey((current) => {
      const [year, month] = String(current || getCalendarMonthKey()).split("-").map(Number);
      const next = new Date(year || new Date().getFullYear(), (month || 1) - 1 + offset, 1);
      return getCalendarMonthKey(next);
    });
  }, []);

  const selectCalendarDate = useCallback((dateKey) => {
    const safeDateKey = getCalendarDateKey(dateKey);
    if (!safeDateKey) return;
    setSelectedCalendarDateKey(safeDateKey);
    setCalendarItemForm((current) => ({
      ...current,
      date: safeDateKey,
    }));
  }, []);

  const savePersonalCalendarItem = useCallback((event) => {
    event.preventDefault();
    const normalized = normalizePersonalCalendarItem({
      ...calendarItemForm,
      id: `personal-${Date.now()}`,
      createdAt: new Date().toISOString(),
    });
    if (!normalized) {
      showToast("Add a title and date first.", { tone: "warn", duration: 1800 });
      return;
    }
    setPersonalCalendarItems((current) => [normalized, ...(current || [])].slice(0, 160));
    setSelectedCalendarDateKey(normalized.date);
    setCalendarMonthKey(getCalendarMonthKey(new Date(`${normalized.date}T12:00:00`)));
    setCalendarItemForm({
      title: "",
      type: "plan",
      date: normalized.date,
      time: "",
      city: normalized.city,
      notes: "",
      reminderMode: "off",
    });
    showToast("Calendar item saved.", { tone: "ok", duration: 1600 });
  }, [calendarItemForm, setPersonalCalendarItems, showToast]);

  const removePersonalCalendarItem = useCallback((itemId) => {
    const safeId = String(itemId || "").trim();
    if (!safeId) return;
    setPersonalCalendarItems((current) =>
      (current || []).filter((item) => String(item.id || "") !== safeId)
    );
    showToast("Calendar item removed.", { tone: "info", duration: 1400 });
  }, [setPersonalCalendarItems, showToast]);

  const setPersonalCalendarReminderMode = useCallback((itemId, mode) => {
    const safeId = String(itemId || "").trim();
    const safeMode = ["day_before", "day_of", "hour_before"].includes(String(mode || ""))
      ? String(mode)
      : "off";
    if (!safeId) return;
    setPersonalCalendarItems((current) =>
      (current || []).map((item) =>
        String(item.id || "") === safeId ? { ...item, reminderMode: safeMode } : item
      )
    );
    showToast(safeMode === "off" ? "Reminder removed." : "Reminder saved.", {
      tone: safeMode === "off" ? "info" : "ok",
      duration: 1400,
    });
  }, [setPersonalCalendarItems, showToast]);

  const toggleFollowMember = async (targetUserId) => {
    const normalizedTarget = String(targetUserId || "");
    if (!user?.id || !normalizedTarget || normalizedTarget === String(user.id)) return;

    const isFollowing = followingIdSet.has(normalizedTarget);

    if (isFollowing) {
      const { error } = await supabase
        .from("member_following")
        .delete()
        .eq("follower_user_id", user.id)
        .eq("followed_user_id", normalizedTarget);

      if (error) {
        setNetworkWarning("Could not update follow state right now.");
        return;
      }

      setFollowingUserIds((current) =>
        removeFollowingLocalState({ followingUserIds: current, targetUserId: normalizedTarget }).followingUserIds
      );
      setFollowingFeedRows((current) =>
        removeFollowingLocalState({ followingFeedRows: current, targetUserId: normalizedTarget }).followingFeedRows
      );
      showToast("Member removed from trusted signal.", { tone: "info", duration: 2100 });
      return;
    }

    const { error } = await supabase
      .from("member_following")
      .insert([
        {
          follower_user_id: user.id,
          followed_user_id: normalizedTarget,
        },
      ]);

    if (error) {
      setNetworkWarning("Could not follow member right now.");
      return;
    }

    setFollowingUserIds((current) => addFollowingUserIdLocalState(current, normalizedTarget));
    showToast("Member added to your trusted signal.", { tone: "ok", duration: 2100 });
    await loadTrustNetwork();
  };

  const openProfileMessage = () => {
    if (!isViewingAnotherMember || !viewedTargetUserId) {
      showToast("Open another member profile to send a message.", { tone: "info", duration: 2200 });
      return;
    }
    router.push(`/messages?user=${encodeURIComponent(viewedTargetUserId)}`);
  };

  const toggleProfileFollow = async () => {
    if (!isViewingAnotherMember || !viewedTargetUserId) {
      showToast("Open another member profile to follow them.", { tone: "info", duration: 2200 });
      return;
    }
    await toggleFollowMember(viewedTargetUserId);
  };

  const reportProfile = () => {
    if (!isViewingAnotherMember || !viewedTargetUserId) {
      showToast("Open another member profile to report.", { tone: "info", duration: 2200 });
      return;
    }
    addReport({
      targetType: "member-profile",
      targetId: viewedTargetUserId,
      city: effectiveHomeCity || "",
      title: viewedDisplayName,
      reason: "Safety concern",
      message: "Reported from Favorites profile view.",
    });
    showToast("Report sent. Thanks for keeping the atlas safe.", { tone: "info", duration: 2400 });
  };

  if (!isReady || !isMember) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center px-6">
        <PageOpeningState
          title={t("favorites.opening", "Opening your atlas...")}
          subtitle={t("favorites.openingProfileSubtitle", "Loading your profile, favorites and calendar.")}
          tone="amber"
        />
      </main>
    );
  }

  return (
    <main className="qa-page min-h-screen bg-[#07080c] px-4 py-6 pb-8 text-white sm:px-6 sm:py-8 sm:pb-12">
      <ActionToast toast={toast} />
      <div className="qa-shell relative">
        <section className="qa-panel qa-premium-card relative mb-4 overflow-hidden rounded-[24px] border border-white/10 bg-[#0d1528] p-5 shadow-[0_20px_54px_rgba(0,0,0,0.28)] sm:mb-5 sm:rounded-[28px] sm:p-7">
          <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-[#88d9d4]/[0.09] blur-3xl" />
          <div className="pointer-events-none absolute inset-x-8 bottom-0 h-px bg-gradient-to-r from-transparent via-[#f5a9c6]/45 to-transparent" />
          <div className="relative z-10 max-w-4xl">
            <p className="max-w-[calc(100%-0.25rem)] text-base font-medium tracking-[-0.01em] text-white/68 sm:text-xl">
              {isReadOnlyPublicProfileView ? `${effectiveDisplayName}'s profile` : `${greeting}, ${displayName}`}
            </p>
            <h1 className="qa-display qa-h1 mt-3 inline-flex items-center gap-3 text-3xl font-bold tracking-[-0.05em] text-[#fff8fc] sm:gap-4 sm:text-5xl">
              <BrandMark iconOnly className="h-9 w-9 sm:h-12 sm:w-12" />
              {isReadOnlyPublicProfileView ? t("favorites.memberProfile", "Member Profile") : "My Atlas"}
            </h1>
            <p className="qa-lead mt-3 max-w-2xl text-sm text-white/60 sm:mt-4 sm:text-base">
              {isReadOnlyPublicProfileView
                ? t("favorites.publicSignal", "Public queer signal across identity, vibe, and contributor presence.")
                : t("favorites.profileIntro", "Your profile, saved places and events, and personal calendar.")}
            </p>
            {!isReadOnlyPublicProfileView && isAtlasLoading && (
              <div className="mt-4 max-w-sm animate-pulse" aria-hidden="true">
                <div className="h-3 w-40 rounded-full bg-white/12" />
              </div>
            )}
            {!isReadOnlyPublicProfileView && atlasLoadError && (
              <div className="mt-4 inline-flex items-center gap-3 rounded-xl border border-rose-300/20 bg-rose-300/8 px-3 py-2 text-xs text-rose-100">
                <span>{atlasLoadError}</span>
                <button
                  type="button"
                  onClick={() => loadAtlasData(favorites)}
                  className="rounded-full border border-rose-200/25 bg-rose-200/10 px-3 py-1 text-[11px] text-rose-100 transition hover:border-rose-200/40"
                >
                  {t("favorites.retry", "Retry")}
                </button>
              </div>
            )}
            {!isReadOnlyPublicProfileView && syncWarning && (
              <div className="mt-3 inline-flex rounded-xl border border-amber-200/20 bg-amber-200/10 px-3 py-2 text-xs text-amber-100">
                {syncWarning}
              </div>
            )}
          </div>
          {!isReadOnlyPublicProfileView ? (
            <div className="relative z-10 mt-5 border-t border-white/[0.08] pt-4 sm:mt-6 sm:pt-5">
              <PageControls
                variant="editorial-rail"
                controlsRef={favoritesControlsRef}
                controlButtonsRef={favoritesControlButtonsRef}
                buttons={profileTabs.map((tab) => ({ id: tab.id, label: tab.label }))}
                ariaLabel={t("favorites.sections", "My Atlas sections")}
                mobileCompact
                mobileLayout="fit"
                mobileLabelsById={{
                  about: atlasCopy.profile,
                  calendar: atlasCopy.calendar,
                  saved: atlasCopy.collections,
                }}
                activeId={activeProfileTab}
                onSelect={selectAtlasTab}
              />
            </div>
          ) : null}
        </section>

        {isProfileAboutTab && !isEditingAbout ? (
          <FavoritesProfileHome
            isReadOnly={isReadOnlyPublicProfileView}
            isLoading={viewedProfileLoading}
            error={viewedProfileError}
            displayName={effectiveDisplayName}
            displayInitials={displayInitials}
            avatarUrl={effectiveAvatarUrl}
            showAvatarImage={shouldRenderAvatarImage}
            avatarInputRef={avatarFileInputRef}
            onAvatarSelected={onProfileAvatarSelected}
            onEditAvatar={openAvatarEditor}
            onAvatarError={() => setProfileAvatarLoadFailed(true)}
            titleLabel={memberTitleMeta.label || "Contributor"}
            visibilityLabel={profileVisibilityLabel}
            locationLabel={profileLocationLabel}
            pronouns={effectivePronouns}
            about={profileAboutMe}
            vibeChips={profileVibeChips}
            citySignals={profileCitySignals}
            stats={isReadOnlyPublicProfileView
              ? [
                  { label: "Contributions", value: atlasCredScore },
                  { label: "Places", value: atlasPlacesAdded },
                  { label: "Events", value: atlasEventsAdded },
                  { label: "Friends", value: effectiveProfileFriends.length },
                ]
              : [
                  { label: atlasCopy.collections, value: totalPlaces + totalEvents, onClick: () => selectAtlasTab("saved") },
                  { label: "Cities", value: totalCities, onClick: () => router.push("/cities") },
                  { label: "Friends", value: effectiveProfileFriends.length },
                ]}
            recentSaves={recentSaves}
            friends={effectiveProfileFriends}
            friendsLoading={viewedProfileFriendsLoading}
            memories={effectiveProfileMemories}
            memoriesLoading={viewedProfileMemoriesLoading}
            stories={effectiveProfileStories}
            storiesLoading={profileStoriesLoading}
            showStoryForm={showProfileStoryForm}
            storyForm={profileStoryForm}
            setStoryForm={setProfileStoryForm}
            onToggleStoryForm={() => setShowProfileStoryForm((current) => !current)}
            onPublishStory={publishProfileStory}
            onUploadMoment={openMemoriesEditor}
            memoryInputRef={memoryFileInputRef}
            onMemoriesSelected={onProfileMemoriesSelected}
            onRemoveMoment={removeProfileMemory}
            onOpenFriend={openMemberProfileFromFriend}
            onOpenRecentSave={(item) => router.push(citySelectionPath(item.city, item.type === "event" ? { eventId: item.id } : { placeId: item.id }))}

            onEditProfile={() => {
              setProfileForm({
                displayName: memberProfile?.displayName || authMemberName || memberName,
                pronouns: memberProfile?.pronouns || "",
                homeCity: memberProfile?.homeCity || "",
                residentCountry: memberProfile?.residentCountry || "",
              });
              router.push(toLocalePath("/privacy-settings", locale));
            }}
            onCloseProfile={() => router.push("/community")}
            onFollow={toggleProfileFollow}
            isFollowed={isViewedProfileFollowed}
            onMessage={openProfileMessage}
            onReport={reportProfile}
          />
        ) : null}

        {isProfileAboutTab && isEditingAbout ? (
        <section className="qa-premium-card relative mb-6 overflow-hidden rounded-[28px] border border-fuchsia-200/18 bg-[radial-gradient(circle_at_12%_16%,rgba(34,211,238,0.18),transparent_38%),radial-gradient(circle_at_84%_10%,rgba(244,114,182,0.18),transparent_36%),radial-gradient(circle_at_52%_88%,rgba(168,85,247,0.14),transparent_42%),linear-gradient(180deg,rgba(18,14,28,0.97),rgba(8,8,12,0.99))] p-4 shadow-[0_34px_108px_rgba(0,0,0,0.5)] sm:rounded-[30px] sm:p-5">
          <div className="pointer-events-none absolute -left-20 top-0 h-56 w-56 rounded-full bg-cyan-400/7 blur-3xl sm:bg-cyan-400/10" />
          <div className="pointer-events-none absolute -right-24 top-8 h-64 w-64 rounded-full bg-fuchsia-400/7 blur-3xl sm:bg-fuchsia-400/10" />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(130deg,rgba(255,255,255,0.03),transparent_32%)]" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="mt-1 bg-gradient-to-r from-cyan-100 via-fuchsia-100 to-amber-100 bg-clip-text text-xl font-semibold tracking-[-0.02em] text-transparent sm:text-3xl sm:drop-shadow-[0_10px_26px_rgba(217,70,239,0.24)]">
                {isEditingAbout ? "Edit profile" : "Member Signal"}
              </h2>
              <p className="mt-1 text-xs text-white/56 sm:text-sm">
                {isEditingAbout ? "Update the details that make your Atlas feel personal." : "A warmer profile card for identity, vibe, trust, and community presence."}
              </p>
            </div>
            {isViewingAnotherMember ? (
            <div className="sm:absolute sm:right-5 sm:top-5">
              <button
                type="button"
                onClick={() => router.push("/community")}
                className="rounded-full border border-rose-200/60 bg-[linear-gradient(135deg,rgba(251,113,133,0.34),rgba(217,70,239,0.26),rgba(24,10,24,0.92))] px-3 py-2 text-[11px] uppercase tracking-[0.11em] text-rose-50 shadow-[0_0_0_1px_rgba(251,113,133,0.34),0_0_26px_rgba(244,114,182,0.34)] transition duration-300 hover:-translate-y-0.5 hover:border-rose-100/80 hover:shadow-[0_0_0_1px_rgba(251,113,133,0.5),0_0_32px_rgba(244,114,182,0.42)] sm:px-3.5 sm:py-1.5 sm:text-[11px] sm:tracking-[0.11em]"
              >
                Close
              </button>
            </div>
            ) : null}
          </div>

          {isViewingAnotherMember && viewedProfileLoading ? (
            <p className="mt-3 text-xs text-white/66">{locale === "pt" ? "A carregar perfil de membro..." : "Loading member profile..."}</p>
          ) : null}
          {isViewingAnotherMember && viewedProfileError ? (
            <p className="mt-3 rounded-xl border border-amber-200/24 bg-amber-200/12 px-3 py-2 text-xs text-amber-100">
              {viewedProfileError}
            </p>
          ) : null}

          {!isEditingAbout ? (
            <div className="relative z-10 mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]">
              <div className="overflow-hidden rounded-[30px] border border-white/16 bg-[linear-gradient(145deg,rgba(255,255,255,0.16),rgba(255,255,255,0.045)_42%,rgba(8,8,12,0.72))] p-3 shadow-[0_28px_80px_rgba(0,0,0,0.38)] backdrop-blur">
                <div className="relative overflow-hidden rounded-[24px] border border-white/12 bg-[radial-gradient(circle_at_18%_12%,rgba(244,114,182,0.36),transparent_31%),radial-gradient(circle_at_82%_18%,rgba(34,211,238,0.30),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.09),rgba(0,0,0,0.34))] p-4 sm:p-5">
                  <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-fuchsia-300/20 blur-3xl" />
                  <div className="pointer-events-none absolute -bottom-12 left-8 h-40 w-40 rounded-full bg-cyan-300/16 blur-3xl" />
                  <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => {
                        if (!canEditOwnAvatar) return;
                        openAvatarEditor();
                      }}
                      className="group relative inline-flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-[26px] border border-white/24 bg-black/26 text-3xl font-semibold text-white shadow-[0_18px_46px_rgba(0,0,0,0.36)] transition hover:-translate-y-0.5 hover:border-white/40 sm:h-36 sm:w-36 sm:text-4xl"
                      aria-label={canEditOwnAvatar ? "Edit profile image" : "Member profile image"}
                    >
                      <span className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(135deg,rgba(255,255,255,0.16),transparent_48%,rgba(244,114,182,0.16))]" aria-hidden="true" />
                      {shouldRenderAvatarImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={effectiveAvatarUrl}
                          alt={`${displayName || "Queer Atlas member"} profile photo`}
                          className="relative h-[88%] w-[88%] rounded-[22px] object-cover"
                          onError={() => setProfileAvatarLoadFailed(true)}
                        />
                      ) : (
                        <span className="relative inline-flex h-[88%] w-[88%] items-center justify-center rounded-[22px] bg-[linear-gradient(135deg,rgba(244,114,182,0.26),rgba(34,211,238,0.18))]">
                          {displayInitials}
                        </span>
                      )}
                      {canEditOwnAvatar ? (
                        <span className="absolute inset-x-3 bottom-3 rounded-full bg-black/56 px-2 py-1 text-center text-[10px] uppercase tracking-[0.12em] text-white/90 opacity-0 transition group-hover:opacity-100">
                          Change
                        </span>
                      ) : null}
                    </button>
                    <input
                      ref={avatarFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={onProfileAvatarSelected}
                      className="hidden"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap gap-2">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.09em] ${memberTitleMeta.className}`}>
                          {memberTitleMeta.label || "Contributor"}
                        </span>
                        <span className="inline-flex items-center rounded-full border border-cyan-200/24 bg-cyan-200/12 px-2.5 py-1 text-[11px] uppercase tracking-[0.09em] text-cyan-100">
                          {profileVisibilityLabel}
                        </span>
                      </div>
                      <h3 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-5xl">
                        {effectiveDisplayName}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-white/72">
                        {profileAboutMe || (isViewingAnotherMember ? "This member has not added an about line yet." : "Add a short intro so other members understand your vibe.")}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/78">
                        <span className="rounded-full border border-white/12 bg-black/22 px-3 py-1.5">
                          {profileLocationLabel}
                        </span>
                        <span className="rounded-full border border-white/12 bg-black/22 px-3 py-1.5">
                          {effectivePronouns || "Pronouns not set"}
                        </span>
                      </div>
                      {isViewingAnotherMember ? (
                        <div className="mt-5 grid gap-2 sm:grid-cols-3">
                          <button
                            type="button"
                            onClick={toggleProfileFollow}
                            disabled={!viewedTargetUserId || viewedProfileLoading}
                            className="rounded-full border border-cyan-200/30 bg-cyan-200/14 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-cyan-100 transition duration-300 hover:-translate-y-0.5 hover:border-cyan-100/60 hover:bg-cyan-200/24 disabled:cursor-not-allowed disabled:opacity-55 sm:shadow-[0_10px_24px_rgba(34,211,238,0.16)]"
                          >
                            {isViewedProfileFollowed ? "Following" : "Follow"}
                          </button>
                          <button
                            type="button"
                            onClick={openProfileMessage}
                            disabled={!viewedTargetUserId || viewedProfileLoading}
                            className="rounded-full border border-emerald-200/30 bg-emerald-200/14 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-emerald-100 transition duration-300 hover:-translate-y-0.5 hover:border-emerald-100/60 hover:bg-emerald-200/24 disabled:cursor-not-allowed disabled:opacity-55 sm:shadow-[0_10px_24px_rgba(16,185,129,0.16)]"
                          >
                            Message
                          </button>
                          <button
                            type="button"
                            onClick={reportProfile}
                            disabled={!viewedTargetUserId || viewedProfileLoading}
                            className="rounded-full border border-rose-200/30 bg-rose-200/14 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-rose-100 transition duration-300 hover:-translate-y-0.5 hover:border-rose-100/60 hover:bg-rose-200/24 disabled:cursor-not-allowed disabled:opacity-55 sm:shadow-[0_10px_24px_rgba(251,113,133,0.16)]"
                          >
                            Report
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="relative mt-4 rounded-2xl border border-white/12 bg-black/20 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.13em] text-white/70">
                          {isReadOnlyPublicProfileView ? "Friends" : "Your friends"}
                        </p>
                        <p className="mt-1 text-xs text-white/50">
                          {isReadOnlyPublicProfileView
                            ? "Visible trusted connections for this member."
                            : "Members in your trusted signal network."}
                        </p>
                      </div>
                      <span className="rounded-full border border-white/14 bg-white/8 px-2.5 py-1 text-[11px] text-white/62">
                        {effectiveProfileFriends.length}
                      </span>
                    </div>
                    {isReadOnlyPublicProfileView && viewedProfileFriendsLoading ? (
                      <p className="mt-3 text-xs text-white/56">{locale === "pt" ? "A carregar amizades..." : "Loading friends..."}</p>
                    ) : effectiveProfileFriends.length > 0 ? (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                        {effectiveProfileFriends.slice(0, 5).map((friend) => {
                          const friendInitials = String(friend.displayName || "M")
                            .trim()
                            .split(/\s+/)
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((part) => part.charAt(0).toUpperCase())
                            .join("") || "M";
                          return (
                            <button
                              key={`profile-friend-${friend.userId || friend.displayName}`}
                              type="button"
                              onClick={() => openMemberProfileFromFriend(friend)}
                              className="rounded-2xl border border-white/12 bg-white/[0.055] p-2 text-left transition hover:-translate-y-0.5 hover:border-fuchsia-200/32 hover:bg-white/[0.08]"
                            >
                              <div className="flex items-center gap-2">
                                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/14 bg-black/25 text-xs font-semibold text-white">
                                  {friend.avatarUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={friend.avatarUrl} alt={`${friend.displayName || "Queer Atlas member"} profile photo`} className="h-full w-full object-cover" />
                                  ) : (
                                    friendInitials
                                  )}
                                </span>
                                <span className="min-w-0">
                                  <span className="block truncate text-xs font-semibold text-white/90">{friend.displayName}</span>
                                  <span className="block truncate text-[11px] text-white/50">{friend.homeCity || "Atlas member"}</span>
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-3 rounded-xl border border-dashed border-white/12 bg-white/[0.035] px-3 py-2 text-xs text-white/54">
                        {isReadOnlyPublicProfileView
                          ? "No friends are visible for this member yet."
                          : "Follow members from Community to build this row."}
                      </p>
                    )}
                  </div>
                  {!isViewingAnotherMember ? (
                    <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-200/18 bg-cyan-200/[0.09] px-3 py-2.5">
                      <p className="text-xs leading-5 text-cyan-50/82">{locale === "pt" ? "Mantenha este cartão claro, acolhedor e atualizado. É a primeira coisa que outras pessoas leem antes de seguir ou enviar mensagem." : "Keep this card clear, warm, and current. It is the first thing members read before they follow or message you."}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileForm({
                            displayName: memberProfile?.displayName || authMemberName || memberName,
                            pronouns: memberProfile?.pronouns || "",
                            homeCity: memberProfile?.homeCity || "",
                            residentCountry: memberProfile?.residentCountry || "",
                          });
                          router.push(toLocalePath("/privacy-settings", locale));
                        }}
                        className="rounded-full border border-white/18 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:-translate-y-0.5 hover:border-white/32"
                      >
                        Edit profile
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              <aside className="grid gap-3">
                <div className="rounded-[26px] border border-amber-200/24 bg-[linear-gradient(180deg,rgba(251,191,36,0.14),rgba(0,0,0,0.26))] p-4 shadow-[0_18px_48px_rgba(245,158,11,0.10)]">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-amber-100/74">{locale === "pt" ? "Reputação Atlas" : "Atlas Cred"}</p>
                      <p className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-white">{atlasCredLevel}</p>
                    </div>
                    <div className="rounded-2xl border border-white/16 bg-black/24 px-3 py-2 text-right">
                      <p className="text-[10px] uppercase tracking-[0.1em] text-white/52">Signal</p>
                      <p className="text-lg font-semibold text-white">{atlasSignalScore || atlasCredScore}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Number.isFinite(Number(activeMemberRank?.rank)) ? (
                      <span className="rounded-full border border-white/18 bg-white/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.09em] text-white/84">
                        Rank #{Number(activeMemberRank.rank)}
                      </span>
                    ) : null}
                    <span className="rounded-full border border-white/18 bg-white/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.09em] text-white/84">
                      {atlasCredScore} contributions
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {atlasCredBadges.map((badge) => (
                      <span
                        key={`atlas-badge-${badge}`}
                        className="inline-flex items-center rounded-full border border-amber-200/28 bg-amber-100/12 px-2.5 py-1 text-[11px] uppercase tracking-[0.09em] text-amber-100/90"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-[26px] border border-fuchsia-200/22 bg-fuchsia-200/[0.10] p-4 shadow-[0_18px_42px_rgba(217,70,239,0.10)]">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-fuchsia-100/78">Vibe DNA</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {profileVibeChips.length > 0 ? (
                      profileVibeChips.map((chip) => (
                        <span
                          key={`profile-vibe-${chip.key}`}
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] uppercase tracking-[0.09em] transition duration-300 sm:shadow-[0_8px_22px_rgba(0,0,0,0.22)] sm:hover:-translate-y-0.5 ${chip.tone}`}
                        >
                          {chip.label}
                        </span>
                      ))
                    ) : (
                      <span className="rounded-full border border-white/20 bg-white/8 px-2.5 py-1 text-[11px] uppercase tracking-[0.09em] text-white/76">
                        Open Circle
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
                  {publicHighlights.map((item) => (
                    <article
                      key={`public-highlight-${item.label}`}
                      className="rounded-2xl border border-white/12 bg-black/26 px-3 py-3"
                    >
                      <p className="text-[11px] uppercase tracking-[0.1em] text-white/50">{item.label}</p>
                      <p className="mt-1 text-sm font-medium text-white/90">{item.value}</p>
                    </article>
                  ))}
                </div>
              </aside>

              <div className="lg:col-span-2 overflow-hidden rounded-[30px] border border-white/14 bg-[radial-gradient(circle_at_14%_16%,rgba(244,114,182,0.18),transparent_32%),radial-gradient(circle_at_86%_10%,rgba(34,211,238,0.16),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.08),rgba(0,0,0,0.28))] p-3.5 shadow-[0_24px_70px_rgba(0,0,0,0.34)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-white/78">
                      {isReadOnlyPublicProfileView ? "Moments & stories" : "Your moments & stories"}
                    </p>
                    <p className="mt-1 text-xs text-white/52">{locale === "pt" ? "Imagens para o ambiente, histórias para o contexto." : "Images for the mood, stories for the context."}</p>
                  </div>
                  {!isReadOnlyPublicProfileView ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={openMemoriesEditor}
                        className="rounded-full border border-cyan-200/30 bg-cyan-200/12 px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-cyan-100 transition duration-300 hover:-translate-y-0.5 hover:border-cyan-100/60 hover:bg-cyan-200/20"
                      >
                        Upload moment
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowProfileStoryForm((current) => !current)}
                        className="rounded-full border border-fuchsia-200/34 bg-fuchsia-200/14 px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-fuchsia-100 transition duration-300 hover:-translate-y-0.5 hover:border-fuchsia-100/60 hover:bg-fuchsia-200/22"
                      >
                        {showProfileStoryForm ? "Close story" : "Add story"}
                      </button>
                    </div>
                  ) : null}
                </div>
                <input
                  ref={memoryFileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={onProfileMemoriesSelected}
                  className="hidden"
                />

                {showProfileStoryForm && !isReadOnlyPublicProfileView ? (
                  <form onSubmit={publishProfileStory} className="mt-4 rounded-[24px] border border-fuchsia-200/20 bg-black/26 p-3">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        value={profileStoryForm.title}
                        onChange={(event) => setProfileStoryForm((current) => ({ ...current, title: event.target.value }))}
                        placeholder="Story title"
                        className="rounded-xl border border-white/10 bg-black/28 px-3 py-2 text-sm text-white outline-none placeholder:text-white/34"
                      />
                      <input
                        value={profileStoryForm.city}
                        onChange={(event) => setProfileStoryForm((current) => ({ ...current, city: event.target.value }))}
                        placeholder="City or scene"
                        className="rounded-xl border border-white/10 bg-black/28 px-3 py-2 text-sm text-white outline-none placeholder:text-white/34"
                      />
                      <input
                        value={profileStoryForm.category}
                        onChange={(event) => setProfileStoryForm((current) => ({ ...current, category: event.target.value }))}
                        placeholder="Category"
                        className="rounded-xl border border-white/10 bg-black/28 px-3 py-2 text-sm text-white outline-none placeholder:text-white/34"
                      />
                    </div>
                    <textarea
                      value={profileStoryForm.body}
                      onChange={(event) => setProfileStoryForm((current) => ({ ...current, body: event.target.value }))}
                      placeholder="Write a short memory, tip, or scene note for members visiting your profile."
                      className="mt-2 min-h-[96px] w-full rounded-xl border border-white/10 bg-black/28 px-3 py-2 text-sm text-white outline-none placeholder:text-white/34"
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <input
                        value={profileStoryForm.excerpt}
                        onChange={(event) => setProfileStoryForm((current) => ({ ...current, excerpt: event.target.value }))}
                        placeholder="Optional teaser line"
                        className="min-w-[220px] flex-1 rounded-xl border border-white/10 bg-black/28 px-3 py-2 text-sm text-white outline-none placeholder:text-white/34"
                      />
                      <button
                        type="submit"
                        className="rounded-full bg-gradient-to-r from-fuchsia-200 via-rose-200 to-amber-100 px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-black shadow-[0_12px_30px_rgba(244,114,182,0.18)]"
                      >
                        Publish story
                      </button>
                    </div>
                  </form>
                ) : null}

                <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
                  <div className="rounded-[24px] border border-white/12 bg-black/22 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] uppercase tracking-[0.13em] text-cyan-100/76">{locale === "pt" ? "Momentos em fotos" : "Photo moments"}</p>
                      <span className="rounded-full border border-white/12 bg-white/8 px-2.5 py-1 text-[11px] text-white/56">
                        {effectiveProfileMemories.length}/5
                      </span>
                    </div>
                    {isReadOnlyPublicProfileView && viewedProfileMemoriesLoading ? (
                      <p className="mt-3 text-xs text-white/62">{locale === "pt" ? "A carregar momentos..." : "Loading moments..."}</p>
                    ) : null}
                    {effectiveProfileMemories.length > 0 ? (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {effectiveProfileMemories.map((memory, index) => (
                          <article
                            key={String(memory.id)}
                            className={`group relative overflow-hidden rounded-[22px] border border-white/12 bg-black/30 shadow-[0_12px_32px_rgba(0,0,0,0.22)] transition duration-300 hover:-translate-y-0.5 hover:border-fuchsia-200/34 ${
                              index === 0 ? "col-span-2 sm:col-span-2" : ""
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={String(memory.url || "")}
                              alt={`${effectiveDisplayName || "Queer Atlas member"} travel memory ${index + 1}`}
                              className={`${index === 0 ? "h-44" : "h-32"} w-full object-cover object-center transition duration-500 group-hover:scale-[1.03]`}
                            />
                            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.04),transparent_42%,rgba(0,0,0,0.46))]" />
                            {!isReadOnlyPublicProfileView ? (
                              <button
                                type="button"
                                onClick={() => removeProfileMemory(memory.id)}
                                className="absolute right-2 top-2 rounded-full border border-black/45 bg-black/62 px-2 py-1 text-[10px] uppercase tracking-[0.09em] text-white/90"
                              >
                                Remove
                              </button>
                            ) : null}
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-3 rounded-[22px] border border-dashed border-cyan-200/18 bg-cyan-200/[0.045] px-4 py-5 text-sm text-white/62">
                        {isReadOnlyPublicProfileView
                          ? "No public moments yet."
                          : "No moments yet. Upload up to 5 images to make your profile feel more alive."}
                      </div>
                    )}
                  </div>

                  <div className="rounded-[24px] border border-fuchsia-200/16 bg-fuchsia-200/[0.08] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] uppercase tracking-[0.13em] text-fuchsia-100/78">{locale === "pt" ? "Histórias do perfil" : "Profile stories"}</p>
                      <span className="rounded-full border border-white/12 bg-white/8 px-2.5 py-1 text-[11px] text-white/56">
                        {effectiveProfileStories.length}
                      </span>
                    </div>
                    {profileStoriesLoading ? (
                      <p className="mt-3 text-xs text-white/58">{locale === "pt" ? "A carregar histórias..." : "Loading stories..."}</p>
                    ) : effectiveProfileStories.length > 0 ? (
                      <div className="mt-3 space-y-2">
                        {effectiveProfileStories.slice(0, 4).map((story) => (
                          <article
                            key={`profile-story-${story.id}`}
                            className="rounded-[20px] border border-white/12 bg-black/24 p-3 shadow-[0_10px_24px_rgba(0,0,0,0.18)]"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full border border-fuchsia-200/24 bg-fuchsia-200/12 px-2 py-0.5 text-[10px] uppercase tracking-[0.09em] text-fuchsia-100">
                                {story.category || "Profile"}
                              </span>
                              {story.city ? (
                                <span className="text-[11px] text-white/48">{story.city}</span>
                              ) : null}
                            </div>
                            <h4 className="mt-2 text-sm font-semibold text-white">{story.title}</h4>
                            <p className="mt-1 line-clamp-3 text-xs leading-5 text-white/64">
                              {story.excerpt || story.body}
                            </p>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-3 rounded-[22px] border border-dashed border-fuchsia-200/18 bg-black/16 px-4 py-5 text-sm text-white/62">
                        {isReadOnlyPublicProfileView
                          ? "No profile stories yet."
                          : "Add a story so members can read more than a bio."}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={saveAboutProfile} className="qa-profile-edit mt-4 space-y-5">
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5">
                  <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-white/56">{locale === "pt" ? "Nome visível" : "Display name"}</p>
                  <p className="mb-1 text-[11px] text-white/44">{locale === "pt" ? "Aparece publicamente em comentários, seguidores e cartões de membros." : "Shown publicly in comments, follows, and member cards."}</p>
                  <input
                    value={profileForm.displayName}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, displayName: event.target.value }))
                    }
                    placeholder="How members see your name"
                    className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5">
                  <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-white/56">{locale === "pt" ? "Pronomes" : "Pronouns"}</p>
                  <p className="mb-1 text-[11px] text-white/44">{locale === "pt" ? "Opcional, mas ajuda a tornar as interações mais respeitosas." : "Optional, but helpful for respectful interaction."}</p>
                  <input
                    value={profileForm.pronouns}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, pronouns: event.target.value }))
                    }
                    placeholder="Optional, e.g. he/him, she/her, they/them"
                    className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5">
                  <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-white/56">{locale === "pt" ? "Localização" : "Location"}</p>
                  <p className="mb-1 text-[11px] text-white/44">{locale === "pt" ? "A sua cidade principal para que as pessoas entendam a sua cena local." : "Your main city so people understand your local scene."}</p>
                  <input
                    value={profileForm.homeCity}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, homeCity: event.target.value }))
                    }
                    placeholder="City where you are mostly active"
                    className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5">
                  <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-white/56">{locale === "pt" ? "País" : "Country"}</p>
                  <p className="mb-1 text-[11px] text-white/44">{locale === "pt" ? "Acrescenta contexto sobre leis, direitos e condições da comunidade." : "Adds context for laws, rights, and community conditions."}</p>
                  <input
                    value={profileForm.residentCountry}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, residentCountry: event.target.value }))
                    }
                    placeholder="Country for local context"
                    className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5">
                  <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-white/56">{locale === "pt" ? "Data de nascimento" : "Birthday"}</p>
                  <p className="mb-1 text-[11px] text-white/44">{locale === "pt" ? "Opcional. Adicione apenas se se sentir à vontade em partilhar." : "Optional. Only add this if you are comfortable sharing it."}</p>
                  <input
                    type="date"
                    value={profileExtras.birthday}
                    onChange={(event) =>
                      setProfileExtras((current) => ({
                        ...current,
                        birthday: String(event.target.value || "").slice(0, 20),
                      }))
                    }
                    className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5">
                  <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-white/56">{locale === "pt" ? "Interesses" : "What I&apos;m into"}</p>
                  <p className="mb-1 text-[11px] text-white/44">{locale === "pt" ? "Escolha até cinco palavras-chave. Elas definem as etiquetas do seu ADN de vibe." : "Choose up to 5 keywords. These power your Vibe DNA chips."}</p>
                  <input
                    value={profileExtras.vibe}
                    onChange={(event) =>
                      setProfileExtras((current) => ({
                        ...current,
                        vibe: String(event.target.value || "").slice(0, 80),
                      }))
                    }
                    placeholder="Techno, late nights, festivals, underground..."
                    className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PROFILE_VIBE_PRESETS.map((preset) => {
                      const selected = String(profileExtras.vibe || "")
                        .toLowerCase()
                        .split(/[,+/|]/)
                        .map((token) => token.trim())
                        .includes(preset.key);
                      return (
                        <button
                          key={`vibe-preset-${preset.key}`}
                          type="button"
                          onClick={() => {
                            const tokens = String(profileExtras.vibe || "")
                              .split(/[,+/|]/)
                              .map((token) => token.trim().toLowerCase())
                              .filter(Boolean);
                            const nextTokens = selected
                              ? tokens.filter((token) => token !== preset.key)
                              : [...tokens, preset.key];
                            setProfileExtras((current) => ({
                              ...current,
                              vibe: nextTokens.slice(0, 5).join(", "),
                            }));
                          }}
                          className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.1em] transition ${
                            selected
                              ? "border-fuchsia-200/45 bg-fuchsia-200/16 text-fuchsia-100"
                              : "border-white/18 bg-white/8 text-white/78 hover:border-white/30"
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5">
                  <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-white/56">{locale === "pt" ? "Telefone (opcional)" : "Tel (optional)"}</p>
                  <p className="mb-1 text-[11px] text-white/44">{locale === "pt" ? "Para contacto direto com membros de confiança, se quiser." : "For direct contact with trusted members if you choose."}</p>
                  <input
                    value={profileExtras.phone}
                    onChange={(event) =>
                      setProfileExtras((current) => ({
                        ...current,
                        phone: String(event.target.value || "").slice(0, 40),
                      }))
                    }
                    placeholder="Only if you want to share"
                    className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5">
                  <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-white/56">{locale === "pt" ? "E-mail (opcional)" : "Mail (optional)"}</p>
                  <p className="mb-1 text-[11px] text-white/44">{locale === "pt" ? "Use um endereço que se sinta à vontade em partilhar no contexto da comunidade." : "Use an address you are okay sharing in community context."}</p>
                  <input
                    type="email"
                    value={profileExtras.contactEmail}
                    onChange={(event) =>
                      setProfileExtras((current) => ({
                        ...current,
                        contactEmail: String(event.target.value || "").slice(0, 120),
                      }))
                    }
                    placeholder="Optional contact mail"
                    className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5">
                  <Link href="/privacy-settings" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#B9AAF0]">{t("privacy.settings", "Privacy & visibility")}</Link>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/28 p-2.5 sm:col-span-2">
                  <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-white/56">{locale === "pt" ? "Sobre mim (máx. 300)" : "About me (max 300)"}</p>
                  <p className="mb-1 text-[11px] text-white/44">{locale === "pt" ? "Uma breve apresentação para que as pessoas entendam rapidamente quem é." : "A short profile line so people quickly understand you."}</p>
                  <textarea
                    value={profileExtras.about}
                    onChange={(event) =>
                      setProfileExtras((current) => ({
                        ...current,
                        about: String(event.target.value || "").slice(0, 300),
                      }))
                    }
                    placeholder="Short intro about who you are and your social vibe."
                    className="min-h-[90px] w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  className="rounded-full bg-gradient-to-r from-emerald-200 via-teal-200 to-cyan-200 px-4 py-2 text-xs font-semibold uppercase tracking-[0.11em] text-black"
                >
                  Save profile home
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingAbout(false);
                    setIsEditingProfile(false);
                  }}
                  className="rounded-full border border-white/14 bg-white/8 px-4 py-2 text-xs uppercase tracking-[0.12em] text-white/80 transition duration-300 hover:-translate-y-0.5 hover:border-white/26"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
        ) : null}

        {activeProfileTab === "saved" && !isReadOnlyPublicProfileView ? (
          <AtlasCollections
            key={user?.id || "signed-out"}
            userId={user?.id}
            savedPlaces={atlasDataOwner === user?.id ? savedPlaces : []}
            savedEvents={atlasDataOwner === user?.id ? savedEvents : []}
            loading={isAtlasLoading || atlasDataOwner !== user?.id}
            onUnsave={removeFavorite}
            onOpenCalendar={() => selectAtlasTab("calendar")}
            reminderModes={calendarReminderByEventId}
            reminderBusy={calendarReminderBusy}
            onReminder={setCalendarReminderMode}
            pushState={calendarPushState}
            pushAvailable={Boolean(process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY)}
            onEnablePush={enableCalendarPush}
            onDisablePush={disableCalendarPush}
          />
        ) : null}

        {showCalendarSection ? (
        <section className="qa-atlas-section mb-6">
          <details className="mb-5 text-xs text-white/60"><summary className="cursor-pointer py-3">{atlasCopy.legacyCalendar}</summary><button type="button" onClick={importOlderCalendar} className="min-h-11 rounded-xl border border-white/15 px-4 text-cyan-100">{atlasCopy.importCalendar}</button></details>
          <div className="mb-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-rose-100/78">{t("favorites.calendarEyebrow", "My Calendar")}</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-4xl">
                {t("favorites.calendarTitle", "Your plans, beautifully in sync.")}
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/62">
                {t("favorites.calendarSavedIntro", "Saved events and personal moments, together in your calendar.")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start">
              {goingEventCount > 0 ? (
                <span className="inline-flex min-h-10 items-center rounded-full border border-[#f5a9c6]/25 bg-[#f5a9c6]/10 px-3 text-[11px] font-semibold text-[#ffd8e7]">
                  {t("favorites.goingPlans", "{count} going").replace("{count}", String(goingEventCount))}
                </span>
              ) : null}
              <div className="flex items-center rounded-full border border-white/10 bg-[#17121d]/90 p-1 shadow-[0_14px_38px_rgba(0,0,0,0.26)]">
               {[{ id: "agenda", label: t("favorites.agenda", "Agenda") }, { id: "month", label: t("favorites.month", "Month") }].map((view) => (
                <button
                  key={`calendar-view-${view.id}`}
                  type="button"
                  onClick={() => setCalendarView(view.id)}
                  aria-pressed={calendarView === view.id}
                  className={`min-h-10 rounded-full px-4 text-xs font-semibold transition ${
                    calendarView === view.id
                      ? "bg-[#f5a9c6] text-[#24131d] shadow-[0_8px_24px_rgba(245,169,198,0.20)]"
                      : "text-white/58 hover:bg-white/[0.055] hover:text-white"
                  }`}
                >
                  {view.label}
                </button>
              ))}
              </div>
            </div>
          </div>

          {calendarView === "agenda" ? (
            <div className="overflow-hidden rounded-[30px] border border-white/10 bg-[radial-gradient(circle_at_12%_0%,rgba(245,169,198,0.10),transparent_30%),linear-gradient(180deg,#19131f_0%,#120e17_100%)] shadow-[0_28px_82px_rgba(0,0,0,0.32)]">
              <div className="border-b border-white/8 px-4 pb-4 pt-5 sm:px-6 sm:pt-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#f5a9c6]/70">{t("favorites.comingUp", "Coming up")}</p>
                    <h3 className="mt-1 text-2xl font-semibold tracking-[-0.035em] text-[#fff7fb]">{t("favorites.yourAgenda", "Your agenda")}</h3>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button type="button" onClick={calendarPushState === "enabled" ? disableCalendarPush : enableCalendarPush} disabled={calendarPushState === "loading"} className="min-h-10 rounded-full border border-white/10 bg-white/[0.035] px-3 text-xs font-semibold text-white/62 disabled:opacity-60">
                      {calendarPushState === "enabled" ? atlasCopy.disableNotifications : calendarPushState === "loading" ? atlasCopy.loading : atlasCopy.enableNotifications}
                    </button>
                    <button
                      type="button"
                      onClick={() => router.push("/events")}
                      className="min-h-10 rounded-full border border-[#f5a9c6]/22 bg-[#f5a9c6]/10 px-4 text-xs font-semibold text-[#ffd8e7] transition hover:border-[#f5a9c6]/38 hover:bg-[#f5a9c6]/14"
                    >
                        {t("favorites.browseEvents", "Browse events")}
                    </button>
                  </div>
                </div>

                <div className="mt-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {calendarDateStrip.map((day, index) => {
                    const isSelected = selectedCalendarDateKey === day.dateKey;
                    const itemCount = (calendarEntriesByDate.get(day.dateKey) || []).length;
                    return (
                      <button
                        key={`agenda-strip-${day.dateKey}`}
                        type="button"
                        onClick={() => {
                          selectCalendarDate(day.dateKey);
                          document.getElementById(`agenda-date-${day.dateKey}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                        }}
                        aria-label={`${day.weekday} ${day.day}${itemCount ? `, ${itemCount} plans` : ", no plans"}`}
                        className={`relative flex min-h-[4.4rem] min-w-[3.6rem] flex-col items-center justify-center rounded-[18px] border px-3 transition ${
                          isSelected
                            ? "border-[#f5a9c6]/48 bg-[#f5a9c6]/15 text-[#fff7fb]"
                            : index === 0
                              ? "border-[#f5a9c6]/24 bg-[#241825] text-[#fff7fb]"
                              : "border-white/8 bg-white/[0.025] text-white/58 hover:border-white/16 hover:bg-white/[0.045]"
                        }`}
                      >
                        <span className="text-[9px] uppercase tracking-[0.13em]">{day.weekday}</span>
                        <span className="mt-1 text-lg font-semibold">{day.day}</span>
                        {itemCount > 0 ? <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-[#ff78ad]" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="px-4 py-5 sm:px-6 sm:py-7">
                {calendarAgendaGroups.length > 0 ? (
                  <div className="mx-auto max-w-3xl space-y-8">
                    {calendarAgendaGroups.map((group) => {
                      const dayOffset = Math.round((new Date(`${group.dateKey}T12:00:00`).getTime() - new Date(`${todayDateKey}T12:00:00`).getTime()) / 86400000);
                      const dateLabel = dayOffset === 0
                          ? t("favorites.today", "Today")
                        : dayOffset === 1
                          ? t("favorites.tomorrow", "Tomorrow")
                          : new Date(`${group.dateKey}T12:00:00`).toLocaleDateString(locale === "fr" ? "fr-FR" : locale === "de" ? "de-DE" : locale === "es" ? "es-ES" : "en-US", { weekday: "long", month: "short", day: "numeric" });
                      return (
                        <section key={`agenda-group-${group.dateKey}`} id={`agenda-date-${group.dateKey}`} className="scroll-mt-36">
                          <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-white/8 pb-2">
                            <h4 className="text-sm font-semibold text-[#fff7fb]">{dateLabel}</h4>
                            <span className="text-[10px] uppercase tracking-[0.14em] text-white/34">{group.entries.length} {group.entries.length === 1 ? t("favorites.plan", "plan") : t("favorites.plans", "plans")}</span>
                          </div>
                          <div className="space-y-2">
                            {group.entries.map((entry) => {
                              const isEvent = entry.kind === "event";
                              const railClass = isEvent ? (entry.status === "going" ? "bg-[#f5a9c6]" : "bg-[#d7c0ff]") : "bg-[#d8b678]";
                              const sourceLabel = isEvent ? (entry.status === "going" ? t("favorites.going", "Going") : t("favorites.savedEvent", "Saved event")) : entry.type || t("favorites.personal", "Personal");
                              return (
                                <article key={`agenda-${entry.id}`} className="group relative overflow-hidden rounded-[18px] border border-white/8 bg-white/[0.028] transition hover:border-white/14 hover:bg-white/[0.045]">
                                  <span className={`absolute inset-y-0 left-0 w-[3px] ${railClass}`} />
                                  <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                                    <div className="w-12 flex-none text-center">
                                      <span className="block text-sm font-semibold text-[#fff7fb]">{entry.time || t("favorites.allDay", "All day")}</span>
                                    </div>
                                    <div className="min-w-0 flex-1 border-l border-white/8 pl-3 sm:pl-4">
                                      <p className="text-[9px] uppercase tracking-[0.15em] text-white/38">{sourceLabel}</p>
                                      <h5 className="mt-1 truncate text-sm font-semibold text-[#fff7fb] sm:text-base">{entry.title}</h5>
                                       <p className="mt-1 truncate text-xs text-[#bcaeb9]">{entry.city ? formatCityLabel(entry.city) : t("favorites.locationNotSet", "Location not set")}</p>
                                    </div>
                                    {isEvent ? (
                                      <button
                                        type="button"
                                        onClick={() => toggleCalendarGoing(entry.sourceId)}
                                        className={`min-h-10 flex-none rounded-full px-3 text-[10px] font-semibold uppercase tracking-[0.1em] transition ${entry.status === "going" ? "border border-[#f5a9c6]/26 bg-[#f5a9c6]/12 text-[#ffd8e7]" : "bg-[#f5a9c6] text-[#24131d] hover:bg-[#ffc0d7]"}`}
                                      >
                                        {entry.status === "going" ? t("favorites.going", "Going") : t("favorites.markGoing", "Mark as going")}
                                      </button>
                                    ) : null}
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mx-auto flex min-h-72 max-w-md flex-col items-center justify-center px-5 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#f5a9c6]/18 bg-[#f5a9c6]/8 text-2xl" aria-hidden="true">✦</div>
                     <h3 className="mt-5 text-xl font-semibold tracking-[-0.025em] text-[#fff7fb]">{t("favorites.nextPlanTitle", "Your next plan starts here")}</h3>
                     <p className="mt-2 text-sm leading-6 text-[#bcaeb9]">{t("favorites.nextPlanDescription", "Save an event and it will appear here automatically.")}</p>
                     <button type="button" onClick={() => router.push("/events")} className="mt-5 min-h-11 rounded-full bg-[#f5a9c6] px-5 text-sm font-semibold text-[#24131d]">{t("favorites.exploreEvents", "Explore events")}</button>
                  </div>
                )}
              </div>
            </div>
          ) : calendarView === "month" ? (
            <CalendarMonthExperience
              monthKey={calendarMonthKey}
              monthCells={calendarMonthCells}
              entriesByDate={calendarEntriesByDate}
              selectedDateKey={selectedCalendarDateKey}
              todayDateKey={todayDateKey}
              selectedEntries={selectedCalendarEntries}
              itemForm={calendarItemForm}
              setItemForm={setCalendarItemForm}
              onMoveMonth={moveCalendarMonth}
              onToday={() => {
                const today = formatCalendarDateKey(new Date());
                setCalendarMonthKey(getCalendarMonthKey(new Date()));
                selectCalendarDate(today);
              }}
              onSelectDate={selectCalendarDate}
              onSaveItem={savePersonalCalendarItem}
              onRemovePersonal={removePersonalCalendarItem}
              onSetEventReminder={setCalendarReminderMode}
              onSetPersonalReminder={setPersonalCalendarReminderMode}
              onToggleGoing={toggleCalendarGoing}
              onShowOnMap={openCalendarEntryOnMap}
              onDirections={openCalendarDirections}

              onEnablePush={calendarPushState === "enabled" ? disableCalendarPush : enableCalendarPush}
              pushState={calendarPushState}
              reminderBusy={calendarReminderBusy}
              onOpenEvent={(entry) => router.push(citySelectionPath(entry.city, { eventId: entry.sourceId }))}

            />
          ) : (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.18fr)_minmax(24rem,0.82fr)] xl:items-stretch">
            <div className="qa-premium-card rounded-[30px] border border-white/12 bg-[radial-gradient(circle_at_top_left,rgba(251,113,133,0.13),transparent_32%),radial-gradient(circle_at_92%_4%,rgba(34,211,238,0.10),transparent_30%),linear-gradient(180deg,rgba(18,16,22,0.96),rgba(9,9,11,0.99))] p-4 shadow-[0_28px_82px_rgba(0,0,0,0.38)] sm:p-5 xl:h-[54rem] xl:overflow-y-auto">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-white/48">{locale === "pt" ? "Vista mensal" : "Month view"}</p>
                  <h3 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-white">
                    {new Date(`${calendarMonthKey}-01T12:00:00`).toLocaleDateString("en-US", {
                      month: "long",
                      year: "numeric",
                    })}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moveCalendarMonth(-1)}
                    className="rounded-full border border-white/14 bg-white/7 px-3 py-2 text-[11px] uppercase tracking-[0.12em] text-white/72 transition hover:border-white/26"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const today = formatCalendarDateKey(new Date());
                      setCalendarMonthKey(getCalendarMonthKey(new Date()));
                      selectCalendarDate(today);
                    }}
                    className="rounded-full border border-rose-200/24 bg-rose-200/12 px-3 py-2 text-[11px] uppercase tracking-[0.12em] text-rose-100 transition hover:border-rose-200/42"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCalendarMonth(1)}
                    className="rounded-full border border-white/14 bg-white/7 px-3 py-2 text-[11px] uppercase tracking-[0.12em] text-white/72 transition hover:border-white/26"
                  >
                    Next
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2 text-center text-[10px] uppercase tracking-[0.14em] text-white/42">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((dayLabel) => (
                  <div key={`calendar-weekday-${dayLabel}`} className="py-1">
                    {dayLabel}
                  </div>
                ))}
              </div>

              <div className="mt-2 grid grid-cols-7 gap-2">
                {calendarMonthCells.map((day) => {
                  const entries = calendarEntriesByDate.get(day.dateKey) || [];
                  const isSelected = selectedCalendarDateKey === day.dateKey;
                  const isToday = todayDateKey === day.dateKey;
                  const hasEvent = entries.some((entry) => entry.kind === "event");
                  const hasPersonal = entries.some((entry) => entry.kind === "personal");
                  return (
                    <button
                      key={`calendar-day-${day.dateKey}`}
                      type="button"
                      onClick={() => selectCalendarDate(day.dateKey)}
                      className={`min-h-[5.8rem] rounded-[20px] border p-2 text-left transition ${
                        isSelected
                          ? "border-cyan-100/48 bg-cyan-200/14 shadow-[0_0_0_1px_rgba(34,211,238,0.25),0_18px_42px_rgba(34,211,238,0.10)]"
                          : isToday
                            ? "border-rose-200/34 bg-rose-200/12"
                            : day.isCurrentMonth
                              ? "border-white/10 bg-white/[0.035] hover:border-white/22 hover:bg-white/[0.055]"
                              : "border-white/6 bg-white/[0.018] opacity-45 hover:opacity-75"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-sm font-semibold ${isSelected ? "text-cyan-50" : "text-white/82"}`}>
                          {day.dayNumber}
                        </span>
                        {entries.length > 0 ? (
                          <span className="rounded-full border border-white/12 bg-black/30 px-1.5 py-0.5 text-[10px] text-white/70">
                            {entries.length}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1">
                        {hasEvent ? <span className="h-2 w-2 rounded-full bg-rose-300" /> : null}

                        {hasPersonal ? <span className="h-2 w-2 rounded-full bg-amber-300" /> : null}
                      </div>
                      {entries[0]?.title ? (
                        <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-white/54">
                          {entries[0].title}
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>

            </div>

            <aside className="qa-premium-card rounded-[30px] border border-white/12 bg-[radial-gradient(circle_at_top_right,rgba(251,113,133,0.12),transparent_34%),linear-gradient(180deg,rgba(22,15,20,0.96),rgba(9,9,11,0.99))] p-5 shadow-[0_28px_82px_rgba(0,0,0,0.38)] xl:h-[54rem] xl:overflow-y-auto">
              <div className="mb-4">
                <p className="text-[10px] uppercase tracking-[0.18em] text-rose-100/70">{locale === "pt" ? "Dia selecionado" : "Selected day"}</p>
                <h3 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-white">
                  {formatDate(selectedCalendarDateKey)}
                </h3>
                <p className="mt-2 text-xs leading-5 text-white/56">
                  {selectedCalendarEntries.length > 0
                    ? `${selectedCalendarEntries.length} item${selectedCalendarEntries.length === 1 ? "" : "s"} planned.`
                    : "Nothing planned yet. Add something cute."}
                </p>
              </div>

              <div className="space-y-3">
                {selectedCalendarEntries.length > 0 ? (
                  selectedCalendarEntries.map((entry) => {
                    const isPersonal = entry.kind === "personal";
                    const isEvent = entry.kind === "event";
                    const toneClass = isEvent
                      ? "border-rose-200/18 bg-rose-200/[0.075] text-rose-100"
                      : "border-amber-200/18 bg-amber-200/[0.075] text-amber-100";
                    return (
                      <article
                        key={`selected-calendar-${entry.id}`}
                        className="rounded-[22px] border border-white/10 bg-white/[0.04] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className={`rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] ${toneClass}`}>
                              {isEvent ? "Saved event" : entry.type || "Personal"}
                            </span>
                            <h4 className="mt-2 truncate text-sm font-semibold text-white">{entry.title}</h4>
                            <p className="mt-1 text-xs text-white/54">
                              {entry.time ? `${entry.time} - ` : ""}
                              {entry.city ? formatCityLabel(entry.city) : "No city set"}
                            </p>
                            {entry.notes ? (
                              <p className="mt-2 text-xs leading-5 text-white/58">{entry.notes}</p>
                            ) : null}
                          </div>
                          {entry.reminderMode && entry.reminderMode !== "off" ? (
                            <span className="rounded-full border border-emerald-200/20 bg-emerald-200/10 px-2 py-1 text-[10px] text-emerald-100">
                              Reminder
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {isEvent ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setCalendarReminderMode(entry.sourceId, entry.reminderMode === "day_of" ? "off" : "day_of")}
                                className={`rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.11em] transition ${
                                  entry.reminderMode === "day_of"
                                    ? "border-cyan-200/36 bg-cyan-200/16 text-cyan-100"
                                    : "border-white/14 bg-white/8 text-white/70 hover:border-white/26"
                                }`}
                              >
                                Day-of
                              </button>
                              <button
                                type="button"
                                onClick={() => setCalendarReminderMode(entry.sourceId, entry.reminderMode === "day_before" ? "off" : "day_before")}
                                className={`rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.11em] transition ${
                                  entry.reminderMode === "day_before"
                                    ? "border-amber-200/36 bg-amber-200/16 text-amber-100"
                                    : "border-white/14 bg-white/8 text-white/70 hover:border-white/26"
                                }`}
                              >
                                1 day before
                              </button>
                              <button
                                type="button"
                                onClick={() => router.push(citySelectionPath(entry.city, { eventId: entry.sourceId }))}
                                className="rounded-full border border-rose-200/24 bg-rose-200/12 px-3 py-1 text-[10px] uppercase tracking-[0.11em] text-rose-100 transition hover:border-rose-200/42"
                              >
                                Open
                              </button>

                            </>
                          ) : null}
                          {isPersonal ? (
                            <>
                              {[
                                { id: "day_of", label: "Day-of" },
                                { id: "day_before", label: "1 day before" },
                                { id: "hour_before", label: "1 hour" },
                              ].map((mode) => (
                                <button
                                  key={`personal-reminder-${entry.id}-${mode.id}`}
                                  type="button"
                                  onClick={() => setPersonalCalendarReminderMode(entry.sourceId, entry.reminderMode === mode.id ? "off" : mode.id)}
                                  className={`rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.11em] transition ${
                                    entry.reminderMode === mode.id
                                      ? "border-amber-200/36 bg-amber-200/16 text-amber-100"
                                      : "border-white/14 bg-white/8 text-white/70 hover:border-white/26"
                                  }`}
                                >
                                  {mode.label}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => removePersonalCalendarItem(entry.sourceId)}
                                className="rounded-full border border-rose-200/20 bg-rose-200/10 px-3 py-1 text-[10px] uppercase tracking-[0.11em] text-rose-100 transition hover:border-rose-200/38"
                              >
                                Remove
                              </button>
                            </>
                          ) : null}
                          {null}
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <div className="rounded-[22px] border border-dashed border-white/12 bg-white/[0.025] px-4 py-6 text-sm leading-6 text-white/48">
                    No items on this day yet. Add a plan, reminder, meetup, or travel note below.
                  </div>
                )}
              </div>

              <form onSubmit={savePersonalCalendarItem} className="mt-5 rounded-[24px] border border-white/10 bg-white/[0.04] p-4">
                <p className="text-[10px] uppercase tracking-[0.18em] text-white/46">{locale === "pt" ? "Adicionar ao calendário" : "Add to calendar"}</p>
                <div className="mt-3 grid gap-2">
                  <input
                    value={calendarItemForm.title}
                    onChange={(event) => setCalendarItemForm((current) => ({ ...current, title: event.target.value }))}
                    placeholder="Title"
                    className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-rose-200/40"
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <select
                      value={calendarItemForm.type}
                      onChange={(event) => setCalendarItemForm((current) => ({ ...current, type: event.target.value }))}
                      className="rounded-2xl border border-white/12 bg-[#151018] px-3.5 py-3 text-sm text-white outline-none focus:border-rose-200/40 [&_option]:bg-[#151018]"
                    >
                      <option value="plan">Plan</option>
                      <option value="reminder">Reminder</option>
                      <option value="meetup">Meetup</option>
                      <option value="travel">Travel</option>
                      <option value="personal">Personal</option>
                    </select>
                    <input
                      type="date"
                      value={calendarItemForm.date}
                      onChange={(event) => {
                        const nextDate = event.target.value;
                        setCalendarItemForm((current) => ({ ...current, date: nextDate }));
                        selectCalendarDate(nextDate);
                        setCalendarMonthKey(getCalendarMonthKey(new Date(`${nextDate}T12:00:00`)));
                      }}
                      className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-3 text-sm text-white outline-none focus:border-rose-200/40"
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="time"
                      value={calendarItemForm.time}
                      onChange={(event) => setCalendarItemForm((current) => ({ ...current, time: event.target.value }))}
                      className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-3 text-sm text-white outline-none focus:border-rose-200/40"
                    />
                    <input
                      value={calendarItemForm.city}
                      onChange={(event) => setCalendarItemForm((current) => ({ ...current, city: event.target.value }))}
                      placeholder="City optional"
                      className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-rose-200/40"
                    />
                  </div>
                  <select
                    value={calendarItemForm.reminderMode}
                    onChange={(event) => setCalendarItemForm((current) => ({ ...current, reminderMode: event.target.value }))}
                    className="rounded-2xl border border-white/12 bg-[#151018] px-3.5 py-3 text-sm text-white outline-none focus:border-rose-200/40 [&_option]:bg-[#151018]"
                  >
                    <option value="off">{locale === "pt" ? "Sem lembrete" : "No reminder"}</option>
                    <option value="day_of">{locale === "pt" ? "Lembrete no próprio dia" : "Day-of reminder"}</option>
                    <option value="day_before">1 day before</option>
                    <option value="hour_before">1 hour before</option>
                  </select>
                  <textarea
                    value={calendarItemForm.notes}
                    onChange={(event) => setCalendarItemForm((current) => ({ ...current, notes: event.target.value }))}
                    placeholder="Notes optional"
                    className="min-h-20 resize-none rounded-2xl border border-white/12 bg-black/30 px-3.5 py-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-rose-200/40"
                  />
                  <button
                    type="submit"
                    className="rounded-full bg-gradient-to-r from-rose-200 via-fuchsia-200 to-cyan-200 px-4 py-3 text-sm font-semibold text-black shadow-[0_16px_40px_rgba(244,114,182,0.18)] transition hover:brightness-105"
                  >
                    Save calendar item
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push("/events")}
                    className="rounded-full border border-white/14 bg-white/[0.065] px-4 py-2.5 text-xs uppercase tracking-[0.12em] text-white/72 transition hover:border-white/26"
                  >
                    Browse events
                  </button>
                </div>
              </form>
            </aside>
          </div>
          )}
        </section>
        ) : null}

      </div>
    </main>
  );
}

