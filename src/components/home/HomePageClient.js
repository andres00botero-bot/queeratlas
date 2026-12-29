"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import heroStyles from "./HomeHero.module.css";
import HomeAccountMenu from "./HomeAccountMenu";
import { homeHeaderCopy } from "@/lib/i18n/homeHeader";
import { selectCityNews } from "@/lib/homePersonalization";
import { homeUpdatesCopy } from "@/lib/i18n/homeUpdates";
import { AssignmentLink, useMyAssignments } from "@/components/ambassador/AmbassadorLink";
import AmbassadorBadge from "@/components/ambassador/AmbassadorBadge";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { cityPath, citySelectionPath } from "@/lib/cityRouting";
import { cityCoreConfig } from "@/lib/cityCore";
import { trackKpiEvent } from "@/lib/analytics";
import { readLocalJson, writeLocalJson, writeLocalValue } from "@/lib/storage";
import { memberReturnTarget } from "@/lib/memberReturnTarget";
import { readRuntimeCache, writeRuntimeCache } from "@/lib/runtimeCache";
import { resolveAdminAccess } from "@/lib/adminAccess";
import { formatDateShort } from "@/lib/dateDisplay";
import { ChevronDown, Globe2, Heart, Search } from "lucide-react";
import HomeVenueIntelligence from "@/components/home/HomeVenueIntelligence";
import HomeAtlasFeatures from "@/components/home/HomeAtlasFeatures";
import { DonationCallout, HomeDiscoverySection } from "@/components/home/HomeDeferredSections";
import { isEventStatusDiscoverable } from "@/features/events/eventStatus";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getPublishedLocales } from "@/lib/i18n/locales";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { fetchHomeSearch } from "@/lib/homeSearch";
import { privacyCall, privacyChanged } from "@/lib/memberPrivacy";
import MemberWelcomeModal from "@/components/home/MemberWelcomeModal";

const PENDING_SIGNUP_PROFILE_KEY = "qa_pending_signup_profile";
const HOME_DATA_CACHE_KEY = "qa_home_data_v6";
const HOME_FOCUS_CITY_KEY = "qa_home_focus_city";
const LAST_EXPLORED_CITY_KEY = "qa_last_explored_city";
const HOME_DATA_CACHE_TTL_MS = 3 * 60 * 1000;
const HOME_CITY_OPTIONS = Object.keys(cityCoreConfig).sort((a, b) =>
  formatCityLabel(a).localeCompare(formatCityLabel(b))
);
const HOME_COUNTRY_COUNT = new Set(
  Object.values(cityCoreConfig).map((city) => city?.country).filter(Boolean)
).size;
const HomeDeferredSections = dynamic(() => import("@/components/home/HomeDeferredSections"));
const HomeContactSection = dynamic(() => import("@/components/home/HomeContactSection"));
const HomeAuthModal = dynamic(() => import("@/components/home/HomeAuthModal"));
function getResultMeta(result) {
  if (result.type === "city") return `City | ${result.country || "Global"}`;
  if (result.type === "place") return `${result.city || "City"} | Place`;
  return `${result.city || "City"} | Event`;
}

function parseNewsTimestamp(value) {
  const timestamp = Date.parse(value || "");
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function parseEventTimestamp(value) {
  const timestamp = Date.parse(value || "");
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function getEventStartDate(event = {}) {
  return event?.date || event?.start_date || event?.startDate || "";
}

function getEventEndDate(event = {}) {
  return event?.end_date || event?.endDate || getEventStartDate(event);
}

function formatEventDateRange(event = {}) {
  const startDate = getEventStartDate(event);
  const endDate = getEventEndDate(event);
  if (startDate && endDate && startDate !== endDate) {
    return `${formatDateShort(startDate)}–${formatDateShort(endDate)}`;
  }
  return formatDateShort(startDate || endDate);
}

function getDayStartTimestamp(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  const date = new Date(numeric);
  if (Number.isNaN(date.getTime())) return 0;
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function getUpcomingEventSignal(value, nowTimestamp) {
  const eventTimestamp = parseEventTimestamp(value);
  const todayTimestamp = getDayStartTimestamp(nowTimestamp);
  if (!eventTimestamp || !todayTimestamp) return { label: "UPCOMING", tone: "neutral" };

  const daysAway = Math.round((eventTimestamp - todayTimestamp) / (24 * 60 * 60 * 1000));
  if (daysAway < 0) return { label: "CALENDAR", tone: "neutral" };
  if (daysAway <= 0) return { label: "TODAY", tone: "live" };
  if (daysAway === 1) return { label: "TOMORROW", tone: "today" };
  if (daysAway <= 7) return { label: "THIS WEEK", tone: "week" };
  return { label: "UPCOMING", tone: "neutral" };
}

function formatCityLabel(value) {
  return String(value || "Global")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function normalizeCityValue(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^queer\s+/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function resolveCityOption(value, options = []) {
  const normalized = normalizeCityValue(value);
  if (!normalized) return "";
  return options.find((city) => normalizeCityValue(city) === normalized) || "";
}

function getPlaceSignalScore(place = {}) {
  const reviews = Number(place.reviewCount ?? place.review_count ?? 0) || 0;
  const rating = Number(place.avgRating ?? place.avg_rating ?? 0) || 0;
  return reviews * 100 + Math.round(rating * 10);
}

function compareNewsRecency(a, b) {
  const byCreatedAt =
    parseNewsTimestamp(b.createdAt || b.created_at) - parseNewsTimestamp(a.createdAt || a.created_at);
  if (byCreatedAt !== 0) return byCreatedAt;

  const byDate = parseNewsTimestamp(b.date) - parseNewsTimestamp(a.date);
  if (byDate !== 0) return byDate;

  return String(b.id || "").localeCompare(String(a.id || ""));
}

function scheduleIdleTask(task, timeout = 650) {
  if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
    const idleId = window.requestIdleCallback(() => {
      task();
    }, { timeout });
    return () => window.cancelIdleCallback?.(idleId);
  }
  const timeoutId = window.setTimeout(() => task(), 140);
  return () => window.clearTimeout(timeoutId);
}

export default function HomePageClient({ initialHomeData = null, shortcuts = null, fieldGuide = null }) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const initialEvents = useMemo(
    () => (Array.isArray(initialHomeData?.events) ? initialHomeData.events : []),
    [initialHomeData]
  );
  const initialPlaces = useMemo(
    () => (Array.isArray(initialHomeData?.places) ? initialHomeData.places : []),
    [initialHomeData]
  );
  const initialWorldNews = useMemo(
    () => (Array.isArray(initialHomeData?.worldNews) ? initialHomeData.worldNews : []),
    [initialHomeData]
  );
  const initialWorldNewsFallback = Boolean(initialHomeData?.worldNewsFallback);
  const initialFeaturedVenue = useMemo(
    () => (initialHomeData?.featuredVenue && typeof initialHomeData.featuredVenue === "object" ? initialHomeData.featuredVenue : null),
    [initialHomeData]
  );
  const initialMetrics = initialHomeData?.metrics || null;
  const hasInitialHomeData =
    Boolean(initialHomeData?.complete) || initialEvents.length > 0 || initialPlaces.length > 0 || initialWorldNews.length > 0;
  const [events, setEvents] = useState(initialEvents);
  const [places, setPlaces] = useState(initialPlaces);
  const [homeMetrics, setHomeMetrics] = useState(initialMetrics);
  const [query, setQuery] = useState("");
  const [showSignup, setShowSignup] = useState(false);
  const [showMemberWelcome, setShowMemberWelcome] = useState(false);
  const [authReturnTarget, setAuthReturnTarget] = useState("/");
  const [showSaved, setShowSaved] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(!hasInitialHomeData);
  const [dataError, setDataError] = useState("");
  const [results, setResults] = useState([]);
  const [searchState, setSearchState] = useState("idle");
  const [showResults, setShowResults] = useState(false);
  const [worldNews, setWorldNews] = useState(initialWorldNews);
  const [worldNewsFallback, setWorldNewsFallback] = useState(initialWorldNewsFallback);
  const [featuredVenue, setFeaturedVenue] = useState(initialFeaturedVenue);
  const [favorites, setFavorites] = useState([]);
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authMode, setAuthMode] = useState("signin");
  const [pendingEmailConfirmation, setPendingEmailConfirmation] = useState("");
  const [resetPasswordInput, setResetPasswordInput] = useState("");
  const [resetPasswordConfirmInput, setResetPasswordConfirmInput] = useState("");
  const [showSigninPassword, setShowSigninPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showSignupConfirmPassword, setShowSignupConfirmPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);
  const [signupForm, setSignupForm] = useState({
    displayName: "",
    pronouns: "",
    homeCity: "",
    residentCountry: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showDeferredSections, setShowDeferredSections] = useState(Boolean(fieldGuide));
  const [nowTick, setNowTick] = useState(0);
  const [homeFocusCity, setHomeFocusCity] = useState("");
  const [homeFocusSource, setHomeFocusSource] = useState("");
  const [detectedHomeCity, setDetectedHomeCity] = useState("");
  const [homeCityUpdates, setHomeCityUpdates] = useState(initialHomeData?.localUpdates || {});
  const [homeCitySignals, setHomeCitySignals] = useState(initialHomeData?.citySignals || null);
  const viewedHomeSectionsRef = useRef(new Set());
  const assignments = useMyAssignments();
  const {
    isMember,
    isPasswordRecovery,
    cancelPasswordRecovery,
    memberName,
    memberProfile,
    isLoading: isAuthLoading,
    signInWithGoogle,
    signInWithEmail,
    signInWithPassword,
    signUpWithPassword,
    resetPasswordForEmail,
    updatePassword,
    updateMemberProfile,
    signOut,
    user,
  } = useAuth();
  const currentEmail = String(user?.email || "").trim().toLowerCase();

  const getResultKey = (item) => (
    item.type === "event" ? `event-${item.id}` : String(item.id)
  );

  const isSavedResult = (item) => favorites.includes(getResultKey(item));

  const openSignup = useCallback((target = "/", mode = "signup", source = "home") => {
    setAuthMessage("");
    setAuthMode(mode === "signin" ? "signin" : "signup");
    setPasswordInput("");
    setPendingEmailConfirmation("");
    setResetPasswordInput("");
    setResetPasswordConfirmInput("");
    if (typeof window !== "undefined") {
      localStorage.removeItem("qa_redirect");
    }
    const safeTarget = String(target || "/").startsWith("/") ? String(target || "/") : "/";
    setAuthReturnTarget(safeTarget);
    writeLocalValue("qa_post_login_target", safeTarget);
    trackKpiEvent("home_member_prompt_opened", {
      meta: { source, mode: mode === "signin" ? "signin" : "signup", destination: safeTarget },
    });
    setShowSignup(true);
  }, []);

  const openResult = (item) => {
    if (item.type === "city") {
      router.push(cityPath(item.key || item.id));
      return;
    }

    const cityValue = cityPath(item?.city, "");

    if (!cityValue || (item.type === "event" && cityValue === "/global")) {
      if (item?.type === "event") {
        const offgridEventId = String(item?.id || "").trim();
        const query = offgridEventId ? `?offgridEventId=${encodeURIComponent(offgridEventId)}` : "";
        router.push(`/events${query}`);
      } else {
        router.push("/cities");
      }
      return;
    }

    if (item.type === "place") {
      router.push(citySelectionPath(item.city, { placeId: item.id }));
      return;
    }

    router.push(citySelectionPath(item.city, { eventId: item.id }));
  };

  const saveResult = (item) => {
    if (item.type === "city") {
      openResult(item);
      return;
    }

    if (!isMember) {
      openSignup("/", "signup", "search_save");
      return;
    }

    const favoriteKey = getResultKey(item);
    toggleFavorite(favoriteKey);
    trackKpiEvent("favorite_saved", {
      city: String(item?.city || item?.name || ""),
      targetType: item?.type || "",
      targetId: favoriteKey,
      memberKey: String(memberProfile?.displayName || memberName || "").trim().toLowerCase(),
    });
    setShowSaved(true);

    setTimeout(() => {
      setShowSaved(false);
    }, 1000);
  };

  const fetchHomeData = useCallback(async () => {
    const response = await fetch("/api/home-data", {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`home-data-${response.status}`);
    }

    const payload = await response.json();
    return {
      events: Array.isArray(payload?.events) ? payload.events : [],
      places: Array.isArray(payload?.places) ? payload.places : [],
      worldNews: Array.isArray(payload?.worldNews) ? payload.worldNews : [],
      worldNewsFallback: Boolean(payload?.worldNewsFallback),
      featuredVenue: payload?.featuredVenue && typeof payload.featuredVenue === "object" ? payload.featuredVenue : null,
      metrics: payload?.metrics && typeof payload.metrics === "object" ? payload.metrics : null,
      localUpdates: payload?.localUpdates || {},
      citySignals: payload?.citySignals || [],
      partialData: Boolean(payload?.partialData),
    };
  }, []);

  const toggleFavorite = (id) => {
    const key = String(id);
    let updated;

    if (favorites.includes(key)) {
      updated = favorites.filter((favorite) => favorite !== key);
    } else {
      updated = [...favorites, key];

      const existing = readLocalJson("qa_added", []);

      existing.push({
        id: key,
        date: new Date().toISOString(),
      });

      writeLocalJson("qa_added", existing);
    }

    setFavorites(updated);
    writeLocalJson("qa_favorites", updated);
  };

  const loadHomeData = useCallback(async ({ forceRefresh = false } = {}) => {
    setIsDataLoading(true);
    setDataError("");

    const cached = forceRefresh ? { hit: false, stale: true } : readRuntimeCache(HOME_DATA_CACHE_KEY, HOME_DATA_CACHE_TTL_MS);
    if (cached.hit && cached.data) {
      setEvents(Array.isArray(cached.data.events) ? cached.data.events : []);
      setPlaces(Array.isArray(cached.data.places) ? cached.data.places : []);
      setWorldNews(Array.isArray(cached.data.worldNews) ? cached.data.worldNews : []);
      setWorldNewsFallback(Boolean(cached.data.worldNewsFallback));
      setHomeCityUpdates(cached.data.localUpdates || {});
      setHomeCitySignals(cached.data.citySignals || null);
      if (cached.data.featuredVenue && typeof cached.data.featuredVenue === "object") {
        setFeaturedVenue(cached.data.featuredVenue);
      }
      if (cached.data.metrics && typeof cached.data.metrics === "object") {
        setHomeMetrics(cached.data.metrics);
      }
      setIsDataLoading(false);
      if (!cached.stale) return;
    }

    let payload;
    try {
      payload = await fetchHomeData();
    } catch {
      setDataError("Some live data could not load. Showing available signal.");
      setIsDataLoading(false);
      return;
    }

    const nextEvents = payload.events;
    setHomeCityUpdates(payload.localUpdates);
    setHomeCitySignals(payload.citySignals);
    const nextPlaces = payload.places;
    const nextWorldNews = payload.worldNews;
    const nextWorldNewsFallback = payload.worldNewsFallback;
    const nextFeaturedVenue = payload.featuredVenue;
    const nextMetrics = payload.metrics;

    setEvents(nextEvents);
    setPlaces(nextPlaces);
    setWorldNews(nextWorldNews);
    setWorldNewsFallback(nextWorldNewsFallback);
    setFeaturedVenue(nextFeaturedVenue);
    if (nextMetrics) setHomeMetrics(nextMetrics);
    if (!payload.partialData) writeRuntimeCache(HOME_DATA_CACHE_KEY, {
      events: nextEvents,
      places: nextPlaces,
      worldNews: nextWorldNews,
      worldNewsFallback: nextWorldNewsFallback,
      featuredVenue: nextFeaturedVenue,
      metrics: nextMetrics,
      localUpdates: payload.localUpdates,
      citySignals: payload.citySignals,
    });

    if (payload.partialData) {
      setDataError("Some live data could not load. Showing available signal.");
    }
    setIsDataLoading(false);
  }, [fetchHomeData]);

  useEffect(() => {
    if (hasInitialHomeData && !initialHomeData?.partialData) {
      writeRuntimeCache(HOME_DATA_CACHE_KEY, {
        events: initialEvents,
        places: initialPlaces,
        worldNews: initialWorldNews,
        worldNewsFallback: initialWorldNewsFallback,
        featuredVenue: initialFeaturedVenue,
        metrics: initialMetrics,
        localUpdates: initialHomeData?.localUpdates || {},
        citySignals: initialHomeData?.citySignals || [],
      });
      queueMicrotask(() => {
        setIsDataLoading(false);
      });
      return () => {};
    }

    return scheduleIdleTask(() => {
      queueMicrotask(async () => {
        await loadHomeData();
      });
    }, 450);
  }, [
    hasInitialHomeData,
    initialHomeData,
    initialEvents,
    initialFeaturedVenue,
    initialMetrics,
    initialPlaces,
    initialWorldNews,
    initialWorldNewsFallback,
    loadHomeData,
  ]);

  useEffect(() => {
    return scheduleIdleTask(() => {
      queueMicrotask(() => {
        const stored = localStorage.getItem("qa_favorites");
        if (stored) {
          setFavorites((readLocalJson("qa_favorites", []) || []).map((item) => String(item)));
        }
      });
    }, 900);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || isAuthLoading) return;
    const sessionKey = "qa_home_view_tracked_v1";
    try {
      if (sessionStorage.getItem(sessionKey)) return;
      sessionStorage.setItem(sessionKey, "1");
    } catch {
      // Continue with best-effort measurement when session storage is unavailable.
    }
    trackKpiEvent("home_viewed", {
      meta: { member_status: isMember ? "member" : "visitor" },
    });
  }, [isAuthLoading, isMember]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return undefined;
    const sections = [...document.querySelectorAll("[data-home-section]")];
    if (sections.length === 0) return undefined;

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.3) continue;
        const section = String(entry.target.getAttribute("data-home-section") || "").trim();
        if (!section || viewedHomeSectionsRef.current.has(section)) continue;
        viewedHomeSectionsRef.current.add(section);
        trackKpiEvent("home_section_viewed", {
          meta: { section, member_status: isMember ? "member" : "visitor" },
        });
        observer.unobserve(entry.target);
      }
    }, { threshold: [0.3] });

    sections.forEach((section) => {
      const sectionName = String(section.getAttribute("data-home-section") || "").trim();
      if (!viewedHomeSectionsRef.current.has(sectionName)) observer.observe(section);
    });
    return () => observer.disconnect();
  }, [isMember, showDeferredSections]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isPasswordRecovery) return;
    const params = new URLSearchParams(window.location.search);
    const ambassadorSignIn = params.get("ambassador") === "signin";
    if (!ambassadorSignIn && params.get("join") !== "true") return;

    queueMicrotask(() => {
      if (ambassadorSignIn) openSignup("/ambassador", "signin", "ambassador");
      else {
        const target = memberReturnTarget(localStorage.getItem("qa_post_login_target") || localStorage.getItem("qa_redirect") || "/");
        openSignup(target, "signup", "join_link");
      }
      window.history.replaceState({}, "", "/");
    });
  }, [isPasswordRecovery, openSignup]);

  useEffect(() => {
    if (isAuthLoading || !isMember || isPasswordRecovery) return;

    queueMicrotask(() => {
      setShowSignup(false);
    });
  }, [isAuthLoading, isMember, isPasswordRecovery, router]);

  useEffect(() => {
    if (isAuthLoading || !isMember || isPasswordRecovery || typeof window === "undefined") return;

    const raw = localStorage.getItem(PENDING_SIGNUP_PROFILE_KEY);
    if (!raw) return;

    queueMicrotask(async () => {
      try {
        const parsed = JSON.parse(raw);
        const profilePayload = {
          displayName: String(parsed?.displayName || "").trim(),
          pronouns: String(parsed?.pronouns || "").trim(),
          homeCity: String(parsed?.homeCity || "").trim(),
          residentCountry: String(parsed?.residentCountry || "").trim(),
        };

        const result = await updateMemberProfile(profilePayload);
        if (result?.ok) {
          localStorage.removeItem(PENDING_SIGNUP_PROFILE_KEY);
        }
      } catch {
        localStorage.removeItem(PENDING_SIGNUP_PROFILE_KEY);
      }
    });
  }, [isAuthLoading, isMember, isPasswordRecovery, updateMemberProfile]);

  useEffect(() => {
    if (isAuthLoading || !isMember || isPasswordRecovery) { queueMicrotask(() => setShowMemberWelcome(false)); return; }
    let active = true;
    queueMicrotask(async () => {
      try {
        const state = await privacyCall("state");
        const profile = state?.profile || {};
        if (active) setShowMemberWelcome(Boolean(Object.hasOwn(profile, "welcome_seen_at") && profile.joined_at && !profile.welcome_seen_at && !profile.deletion_requested_at));
      } catch {
        if (active) setShowMemberWelcome(false);
      }
    });
    return () => { active = false; };
  }, [isAuthLoading, isMember, isPasswordRecovery]);

  const completeMemberWelcome = useCallback(async (destination) => {
    try {
      await privacyCall("dismiss_welcome");
      privacyChanged();
    } catch {
      return;
    }
    setShowMemberWelcome(false);
    router.push(destination);
  }, [router]);

  useEffect(() => {
    if (!isPasswordRecovery) return;

    queueMicrotask(() => {
      setShowSignup(true);
      setAuthMode("reset");
      setAuthMessage("");
    });
  }, [isPasswordRecovery]);

  useEffect(() => {
    if (isAuthLoading || !isMember) return;

    let active = true;

    const cancel = scheduleIdleTask(() => {
      queueMicrotask(async () => {
        const { isAdmin: adminState } = await resolveAdminAccess({
          email: currentEmail,
        });

        if (!active) return;
        setIsAdmin(adminState);
      });
    }, 1100);

    return () => {
      active = false;
      cancel?.();
    };
  }, [currentEmail, isAuthLoading, isMember]);

  useEffect(() => {
    const normalizedQuery = query.trim();
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      setResults([]);
      setSearchState(normalizedQuery.length < 2 ? "idle" : "loading");
    });
    if (normalizedQuery.length < 2) return () => controller.abort();

    const timeout = setTimeout(async () => {
      try {
        const payload = await fetchHomeSearch(normalizedQuery, {
          signal: controller.signal,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        });
        if (controller.signal.aborted) return;
        setResults(payload.results);
        setSearchState(payload.partialData ? "partial" : "ready");
        setShowResults(true);
      } catch {
        if (controller.signal.aborted) return;
        setResults([]);
        setSearchState("error");
        setShowResults(true);
      }
    }, 300);

    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    let timeoutId = null;

    const trigger = () => {
      if (cancelled) return;
      setShowDeferredSections(true);
    };

    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(() => trigger(), { timeout: 700 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback?.(idleId);
      };
    }

    timeoutId = window.setTimeout(() => trigger(), 300);
    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  const homeNewsItems = useMemo(
    () => [...worldNews].sort(compareNewsRecency).slice(0, 3),
    [worldNews]
  );

  const topCities = useMemo(
    () =>
      homeCitySignals ?? Object.values(
        places.reduce((acc, place) => {
          const city = place.city || "Unknown";

          if (!acc[city]) {
            acc[city] = {
              city,
              count: 0,
              reviews: 0,
            };
          }

          acc[city].count += 1;
          acc[city].reviews += place.reviewCount || 0;

          return acc;
        }, {})
      )
        .sort((a, b) => b.reviews - a.reviews)
        .slice(0, 3),
    [homeCitySignals, places]
  );
  const strongestCitySignal = topCities[0] || null;
  const upcomingEvents = useMemo(() => {
    const nowTimestamp = Number(nowTick || 0);
    const todayTimestamp = getDayStartTimestamp(nowTimestamp);
    return [...events]
      .map((event) => ({ ...event, __ts: parseEventTimestamp(getEventEndDate(event)) }))
      .filter((event) => isEventStatusDiscoverable(event) && event.__ts > 0 && event.__ts >= todayTimestamp)
      .sort((a, b) => a.__ts - b.__ts);
  }, [events, nowTick]);

  const cityOptions = HOME_CITY_OPTIONS;

  useEffect(() => {
    try { if (resolveCityOption(localStorage.getItem(HOME_FOCUS_CITY_KEY), cityOptions)) return; } catch { /* Storage is optional. */ }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    fetch("/api/home-location", { cache: "no-store", signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(result => { if (!controller.signal.aborted) setDetectedHomeCity(resolveCityOption(result?.city, cityOptions)); })
      .catch(() => { /* Keep profile/recent-city fallback when detection is unavailable. */ });
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [cityOptions]);

  useEffect(() => {
    if (typeof window === "undefined" || cityOptions.length === 0 || homeFocusSource === "manual") return;

    let storedCity = "";
    let lastExploredCity = "";
    try {
      storedCity = localStorage.getItem(HOME_FOCUS_CITY_KEY) || "";
      lastExploredCity = localStorage.getItem(LAST_EXPLORED_CITY_KEY) || "";
    } catch {
      // Continue with profile and atlas signals when storage is restricted.
    }

    const candidates = [
      { value: storedCity, source: "manual" },
      { value: detectedHomeCity, source: "location" },
      { value: memberProfile?.homeCity, source: "home" },
      { value: lastExploredCity, source: "recent" },
      { value: strongestCitySignal?.city, source: "popular" },
    ];
    const match = candidates
      .map((candidate) => ({ ...candidate, city: resolveCityOption(candidate.value, cityOptions) }))
      .find((candidate) => candidate.city);

    if (!match) return;
    queueMicrotask(() => {
      setHomeFocusCity(match.city);
      setHomeFocusSource(match.source);
    });
  }, [cityOptions, detectedHomeCity, homeFocusSource, memberProfile?.homeCity, strongestCitySignal?.city]);

  const focusedCity = resolveCityOption(homeFocusCity, cityOptions) || strongestCitySignal?.city || cityOptions[0] || "";
  const cityUpdates = homeCityUpdates[focusedCity];
  const latestPulseNews = useMemo(() => selectCityNews([...worldNews, ...(cityUpdates?.news ? [cityUpdates.news] : [])], focusedCity), [worldNews, focusedCity, cityUpdates]);
  const focusedCityPlaces = useMemo(
    () => places.filter((place) => normalizeCityValue(place?.city) === normalizeCityValue(focusedCity)),
    [focusedCity, places]
  );
  const focusedCityEvents = useMemo(
    () => events.filter((event) => normalizeCityValue(event?.city) === normalizeCityValue(focusedCity)),
    [events, focusedCity]
  );
  const focusedUpcomingEvents = useMemo(
    () => cityUpdates?.events || upcomingEvents.filter((event) => normalizeCityValue(event?.city) === normalizeCityValue(focusedCity))
      .sort((a, b) => parseEventTimestamp(getEventStartDate(a)) - parseEventTimestamp(getEventStartDate(b)))
      .slice(0, 2),
    [cityUpdates, focusedCity, upcomingEvents]
  );
  const focusedVenue = useMemo(
    () => cityUpdates?.venue || [...focusedCityPlaces].sort((a, b) => getPlaceSignalScore(b) - getPlaceSignalScore(a))[0] || null,
    [cityUpdates, focusedCityPlaces]
  );
  const handleHomeFocusCityChange = useCallback((nextCity) => {
    const resolved = resolveCityOption(nextCity, cityOptions);
    if (!resolved) return;
    setHomeFocusCity(resolved);
    setHomeFocusSource("manual");
    try {
      localStorage.setItem(HOME_FOCUS_CITY_KEY, resolved);
    } catch {
      // The selected city remains active for this session when storage is restricted.
    }
    trackKpiEvent("home_city_focus_changed", { city: resolved });
  }, [cityOptions]);

  const trackHomeAction = (action, destination, meta = {}) => {
    trackKpiEvent("home_action_selected", {
      meta: { action, destination, ...meta },
    });
  };

  const submitHomeSearch = (event) => {
    event.preventDefault();
    const normalizedQuery = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    trackKpiEvent("home_search_submitted", {
      meta: {
        source: event.nativeEvent.submitter ? "button" : "keyboard",
        query_length: normalizedQuery.length,
        result_count: results.length,
      },
    });
    router.push(`${toLocalePath("/search", locale)}?q=${encodeURIComponent(normalizedQuery)}`);
  };

  const cityCount = useMemo(
    () => new Set(places.map((place) => place.city).filter(Boolean)).size,
    [places]
  );
  const eventCount = events.length;
  const placeCount = places.length;
  const metricsForCards = useMemo(
    () => ({
      countries:
        Number.isFinite(Number(homeMetrics?.countries))
          ? Number(homeMetrics.countries)
          : HOME_COUNTRY_COUNT,
      cities:
        Number.isFinite(Number(homeMetrics?.cities))
          ? Number(homeMetrics.cities)
          : cityCount,
      places:
        Number.isFinite(Number(homeMetrics?.places))
          ? Number(homeMetrics.places)
          : placeCount,
      events:
        Number.isFinite(Number(homeMetrics?.events))
          ? Number(homeMetrics.events)
          : eventCount,
    }),
    [cityCount, eventCount, homeMetrics, placeCount]
  );
  const formatMetric = (value) => (value > 0 ? String(value) : "-");
  const countryCountDisplay = isDataLoading && !homeMetrics ? "..." : formatMetric(metricsForCards.countries);
  const cityCountDisplay = isDataLoading && !homeMetrics ? "..." : formatMetric(metricsForCards.cities);
  const placeCountDisplay = isDataLoading && !homeMetrics ? "..." : formatMetric(metricsForCards.places);
  const eventCountDisplay = isDataLoading && !homeMetrics ? "..." : formatMetric(metricsForCards.events);

  useEffect(() => {
    queueMicrotask(() => {
      setNowTick(Date.now());
    });
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 60 * 1000);
    return () => {
      window.clearInterval(id);
    };
  }, []);

  const discoveryCards = [
    {
      title: t("home.cities", "Cities"),
      description: t("home.citiesDescription", "Places, safety and local queer life."),
      shortDescription: t("home.citiesShortDescription", "Places, safety and queer life."),
      icon: "Cities",
      metric: `${cityCountDisplay} ${t("home.cities", "cities").toLowerCase()}`,
      surface: "border-[#88d9d4]/22 bg-[#11212b] hover:border-[#88d9d4]/45",
      glow: "bg-[#88d9d4]/18",
      accentLine: "from-transparent via-[#88d9d4]/75 to-transparent",
      iconSurface: "border-[#88d9d4]/25 bg-[#88d9d4]/12 text-[#d7fbf8]",
      metricClass: "text-[#b8f0ed]/82",
      onClick: () => {
        trackHomeAction("cities", "/cities");
        router.push("/cities");
      },
    },
    {
      title: t("home.events", "Events"),
      description: t("home.eventsDescription", "What’s happening tonight and later."),
      shortDescription: t("home.eventsShortDescription", "What’s on tonight and later."),
      icon: "Events",
      metric: `${eventCountDisplay} ${t("home.events", "events").toLowerCase()}`,
      surface: "border-[#f1ba98]/20 bg-[#261d24] hover:border-[#f1ba98]/42",
      glow: "bg-[#f1ba98]/18",
      accentLine: "from-transparent via-[#d8b678]/75 to-transparent",
      iconSurface: "border-[#f1ba98]/24 bg-[#f1ba98]/12 text-[#fff8fc]",
      metricClass: "text-[#f1ba98]/82",
      onClick: () => {
        trackHomeAction("events", "/events");
        router.push("/events");
      },
    },
    {
      title: t("home.news", "News"),
      description: t("home.newsDescription", "Queer news from around the world."),
      shortDescription: t("home.newsDescription", "Queer news from around the world."),
      icon: "News",
      metric: `${homeNewsItems.length || 0} ${t("home.latestStories", "latest stories")}`,
      surface: "border-[#88d9d4]/20 bg-[#14252e] hover:border-[#88d9d4]/42",
      glow: "bg-[#88d9d4]/16",
      accentLine: "from-transparent via-[#88d9d4]/72 to-transparent",
      iconSurface: "border-[#88d9d4]/22 bg-[#88d9d4]/12 text-[#d7fbf8]",
      metricClass: "text-[#b8f0ed]/82",
      onClick: () => {
        trackHomeAction("news", "/now");
        router.push("/now");
      },
    },
  ];
  const participationActions = [
    {
      title: t("home.community", "Community"),
      label: locale === "es" ? (isMember ? "Miembros, empleos y conversaciones en directo" : "Únete a miembros, empleos y conversaciones en directo") : locale === "fr" ? (isMember ? "Membres, opportunités et conversations en direct" : "Rejoignez des membres, des opportunités et des conversations en direct") : (isMember ? "Members, jobs and live conversations" : "Join members, jobs and live conversations"),
      shortLabel: locale === "es" ? (isMember ? "Abrir espacio de miembros" : "Únete a la red") : locale === "fr" ? (isMember ? "Ouvrir l’espace membre" : "Rejoindre le réseau") : (isMember ? "Open member hub" : "Join the network"),
      icon: "Community",
      cardClass: "border-[#88d9d4]/25 bg-[radial-gradient(circle_at_8%_50%,rgba(136,217,212,0.13),transparent_30%),linear-gradient(110deg,rgba(13,35,42,0.96),rgba(14,20,32,0.98))] hover:border-[#88d9d4]/48",
      glowClass: "bg-cyan-300/16",
      lineClass: "from-teal-300 via-cyan-300 to-sky-300",
      iconClass: "border-cyan-100/28 bg-[linear-gradient(145deg,rgba(94,234,212,0.2),rgba(34,211,238,0.11))] text-cyan-50",
      titleClass: "text-white",
      copyClass: "text-cyan-50/58",
      arrowClass: "border-cyan-100/20 bg-cyan-100/[0.07] text-cyan-100/70 group-hover:border-cyan-100/40 group-hover:bg-cyan-100/[0.13] group-hover:text-white",
      onClick: () => {
        trackHomeAction("community", "/community", { member_status: isMember ? "member" : "visitor" });
        if (isMember) {
          router.push("/community");
          return;
        }
        openSignup("/community", "signup", "community");
      },
    },
    {
      title: locale === "es" ? "Contribuir" : locale === "fr" ? "Contribuer" : "Contribute",
      label: locale === "es" ? (isMember ? "Añade lugares, eventos y servicios" : "Únete para aportar lo que sabes") : locale === "fr" ? (isMember ? "Ajoutez des lieux, événements et services" : "Rejoignez-nous pour partager ce que vous savez") : (isMember ? "Add places, events and services" : "Join to add what you know"),
      shortLabel: locale === "es" ? (isMember ? "Aporta lo que sabes" : "Únete y aporta") : locale === "fr" ? (isMember ? "Partagez ce que vous savez" : "Rejoindre et contribuer") : (isMember ? "Add what you know" : "Join & add"),
      icon: "Contribute",
      cardClass: "border-[#f5a9c6]/25 bg-[radial-gradient(circle_at_8%_50%,rgba(245,169,198,0.13),transparent_30%),linear-gradient(110deg,rgba(47,27,43,0.96),rgba(25,18,33,0.98))] hover:border-[#f5a9c6]/48",
      glowClass: "bg-fuchsia-300/17",
      lineClass: "from-rose-300 via-pink-300 to-fuchsia-300",
      iconClass: "border-rose-100/28 bg-[linear-gradient(145deg,rgba(253,164,175,0.2),rgba(232,121,249,0.11))] text-rose-50",
      titleClass: "text-white",
      copyClass: "text-rose-50/58",
      arrowClass: "border-rose-100/20 bg-rose-100/[0.07] text-rose-100/70 group-hover:border-rose-100/40 group-hover:bg-rose-100/[0.13] group-hover:text-white",
      onClick: () => {
        trackHomeAction("contribute", "/contribute", { member_status: isMember ? "member" : "visitor" });
        if (isMember) {
          router.push("/contribute");
          return;
        }
        openSignup("/contribute", "signup", "contribute");
      },
    },
  ];
  const livePulseCards = [
    ...(focusedUpcomingEvents.length ? focusedUpcomingEvents : [null]).map((calendarEvent, index) => {
      const nextEventFreshness = getUpcomingEventSignal(getEventEndDate(calendarEvent), nowTick);
      return {
      key: `next-event-${calendarEvent?.id || index}`,
      kind: "next-event",
      subtitle: `${homeUpdatesCopy(locale).next} · ${formatCityLabel(focusedCity)}`,
      title: calendarEvent?.name || homeUpdatesCopy(locale).empty,
      dateLabel: calendarEvent ? formatEventDateRange(calendarEvent) : homeUpdatesCopy(locale).calendar,
      description: `${formatCityLabel(focusedCity)} - ${
        calendarEvent ? formatEventDateRange(calendarEvent) : t("home.noDate", "No date available")
      }.`,
      meta: t("home.localCalendar", "Your local calendar"),
      signalLabel: locale === "fr" ? "Parcours événement" : "Event route",
      signalValue: calendarEvent
        ? `${formatCityLabel(calendarEvent.city)} · ${formatEventDateRange(calendarEvent)}`
        : t("home.openEventsCalendar", "Open the events calendar"),
      badge: nextEventFreshness.label,
      badgeClass:
        nextEventFreshness.tone === "live"
          ? "border-cyan-200/35 bg-cyan-200/14 text-cyan-100"
          : nextEventFreshness.tone === "today"
            ? "border-amber-200/35 bg-amber-200/14 text-amber-100"
            : nextEventFreshness.tone === "week"
              ? "border-violet-200/35 bg-violet-200/14 text-violet-100"
              : "border-white/22 bg-white/8 text-white/80",
      cardClass:
        "border-amber-200/26 bg-[linear-gradient(180deg,rgba(44,28,14,0.78),rgba(16,12,8,0.94))] hover:border-amber-200/46",
      ctaLabel: t("home.openEvent", "Open event"),
      onClick: () => {
        trackHomeAction("next_event", calendarEvent?.id ? "event_detail" : "/events", {
          city: String(calendarEvent?.city || ""),
        });
        if (calendarEvent?.city && calendarEvent?.id) {
          router.push(citySelectionPath(calendarEvent.city, { eventId: calendarEvent.id }));
          return;
        }
        router.push(toLocalePath(`${cityPath(focusedCity)}?section=events`, locale));
      },
    }; }),
    {
      key: "local-pick",
      subtitle: focusedCity ? `${t("home.localPick", "Local pick")} · ${formatCityLabel(focusedCity)}` : t("home.localPick", "Local pick"),
      title: focusedVenue?.name || (focusedCity ? `${t("home.exploreAtlas", "Explore")} ${formatCityLabel(focusedCity)}` : t("home.chooseCity", "Choose a city to begin")),
      description: focusedVenue
        ? `${cityUpdates?.venueCount ?? focusedCityPlaces.length} places and ${cityUpdates?.eventCount ?? focusedCityEvents.length} events mapped in ${formatCityLabel(focusedCity)}.`
        : locale === "fr" ? "Ouvrez le guide de ville pour les lieux, événements, la sécurité et le contexte local." : "Open the city guide for venues, events, safety, and local context.",
      meta: focusedVenue?.type ? String(focusedVenue.type).replaceAll("_", " ") : t("home.cityGuide", "City guide"),
      signalLabel: locale === "fr" ? "Atlas local" : "Local atlas",
      signalValue: `${cityUpdates?.venueCount ?? focusedCityPlaces.length} places · ${cityUpdates?.eventCount ?? focusedCityEvents.length} events`,
      badge: homeFocusSource === "home" ? "Home city" : homeFocusSource === "recent" ? "Recent" : "For you",
      badgeClass: "border-fuchsia-200/24 bg-fuchsia-200/12 text-fuchsia-100/90",
      cardClass:
        "border-fuchsia-200/24 bg-[linear-gradient(180deg,rgba(42,16,36,0.72),rgba(14,10,16,0.92))] hover:border-fuchsia-200/44",
      ctaLabel: focusedVenue ? t("home.openPlace", "Open place") : t("home.openCity", "Open city"),
      onClick: () => {
        trackHomeAction("local_pick", focusedVenue?.id ? "place_detail" : "city_guide", {
          city: String(focusedCity || ""),
        });
        if (focusedVenue?.id && focusedCity) {
          router.push(citySelectionPath(focusedCity, { placeId: focusedVenue.id }));
          return;
        }
        if (focusedCity) {
          router.push(cityPath(focusedCity));
          return;
        }
        router.push("/cities");
      },
    },
    {
      key: "latest-news",
      subtitle: t("home.latestNews", "Latest news"),
      title: latestPulseNews?.title || t("home.noNews", "No published news yet"),
      description: latestPulseNews?.summary || t("home.newsDescription", "Open queer world news"),
      meta: latestPulseNews?.city ? formatCityLabel(latestPulseNews.city) : t("home.editorialDesk", "Editorial desk"),
      signalLabel: t("home.news", "News"),
      signalValue: homeNewsItems.length ? `${homeNewsItems.length} ${t("home.latestStories", "latest stories")}` : t("home.newsDescription", "Open queer world news"),
      badge: latestPulseNews ? (worldNewsFallback ? (locale === "fr" ? "Relais éditorial" : "Editorial fallback") : (locale === "fr" ? "Récent" : "Fresh")) : (locale === "fr" ? "En attente" : "Pending"),
      badgeClass: "border-cyan-200/30 bg-cyan-200/12 text-cyan-100/90",
      cardClass:
        "border-cyan-200/24 bg-[linear-gradient(180deg,rgba(14,28,44,0.74),rgba(10,12,20,0.92))] hover:border-cyan-200/44",
      ctaLabel: t("home.openStory", "Open story"),
      onClick: () => {
        trackHomeAction("latest_news", "/now");
        router.push(toLocalePath(latestPulseNews?.id ? `/now/news/${encodeURIComponent(latestPulseNews.id)}` : "/now/news", locale));
      },
    },
  ];


  const membership = (
<HomeAtlasFeatures
            onAction={() => {
              trackHomeAction("membership_preview", isMember ? "/favorites" : "signup", { member_status: isMember ? "member" : "visitor" });
              if (isMember) {
                router.push("/favorites");
                return;
              }
              openSignup("/favorites", "signup", "membership_preview");
            }}
          />
  );
  const donation = (
<DonationCallout
            onDonate={() => {
              trackHomeAction("donate", "paypal", { currency: "EUR", provider: "paypal" });
            }}
          />
  );
  async function handleHeaderSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    const result = await signOut();
    if (result?.error) {
      setAuthMessage("Could not sign out. Please try again.");
      setIsSigningOut(false);
      return;
    }
    setShowSignup(false);
    window.location.replace("/");
  }
  return (
    <main className="qa-page min-h-screen overflow-x-hidden bg-[#0b1020] text-[#fff8fc]">
      <div className="relative">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_8%,rgba(245,169,198,0.045),transparent_26%),radial-gradient(circle_at_88%_12%,rgba(136,217,212,0.055),transparent_27%),linear-gradient(180deg,#0b1020_0%,#100f22_52%,#0b1020_100%)]" />
        <div className="pointer-events-none absolute left-[-10%] top-20 h-64 w-64 rounded-full bg-[#f5a9c6]/[0.045] blur-3xl" />
        <div className="pointer-events-none absolute right-[-7%] top-24 h-72 w-72 rounded-full bg-[#88d9d4]/[0.055] blur-3xl" />

        <div className="qa-shell qa-shell-home relative flex min-h-screen w-full flex-col pt-0">
          <section data-home-section="hero" className={`${fieldGuide ? heroStyles.hero : ""} relative left-1/2 z-[60] w-screen -translate-x-1/2 overflow-visible rounded-none bg-[#0b1020] px-4 pb-4 pt-4 shadow-[0_22px_72px_rgba(0,0,0,0.32)] backdrop-blur-[1.5px] sm:px-6 sm:pb-4 sm:pt-6 lg:z-[100] lg:min-h-[734px] xl:min-h-[754px] xl:px-8 xl:pb-4 xl:pt-8`}>
            {!fieldGuide && <div className="pointer-events-none absolute inset-0 hidden lg:block">
              <picture>
                <source
                  media="(min-width: 1024px)"
                  srcSet="/home/queer-atlas-contour-globe-v1.png"
                  type="image/png"
                />
                <img
                  src="/home/queer-atlas-contour-globe-v1.png"
                  alt="Stylized globe showing queer destinations worldwide"
                  width="2560"
                  height="1088"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  className="absolute inset-x-0 top-[0.5cm] h-full w-full object-cover object-[center_50%] opacity-[0.94] [filter:brightness(0.88)_contrast(1.06)_saturate(0.92)] lg:origin-right lg:scale-[0.885] lg:object-contain lg:object-right"
                />
              </picture>
            </div>}
            <div className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(100deg,rgba(11,16,32,0.98)_0%,rgba(11,16,32,0.76)_30%,rgba(11,16,32,0.24)_55%,rgba(11,16,32,0.06)_76%,rgba(11,16,32,0.14)_100%)] lg:block" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_92%_8%,rgba(34,211,238,0.11),transparent_34%),radial-gradient(circle_at_4%_45%,rgba(244,114,182,0.075),transparent_32%),linear-gradient(180deg,#03101a_0%,#020914_46%,#01010C_100%)] lg:hidden" />
            <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-24 bg-gradient-to-b from-[#0b1020]/46 via-[#0b1020]/12 to-transparent lg:block" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent via-[#0b1020]/34 to-[#0b1020]" />

            <div data-home-frame className="relative z-10 mx-auto flex w-full max-w-[1720px] flex-col lg:min-h-[686px] xl:min-h-[690px]">
          <div data-home-header className={`mb-5 flex items-center justify-between gap-3 sm:mb-14 sm:gap-4 lg:mb-0 ${isMember ? "max-lg:flex-wrap max-lg:mb-0! max-lg:gap-y-2" : ""}`}>
            <div className="flex items-center gap-2.5 sm:gap-3">
              <Image
                src="/queer-atlas-logo.png"
                alt="Queer Atlas logo"
                width={56}
                height={56}
                priority
                className="h-9 w-9 shrink-0 sm:h-12 sm:w-12"
              />
              <div className="qa-display !text-left text-lg font-semibold tracking-[-0.025em] sm:text-2xl">
                <span className="text-white">Queer</span>{" "}
                <span className="bg-gradient-to-r from-[#88d9d4] via-[#d7c0ff] to-[#f5a9c6] bg-clip-text text-transparent">
                  Atlas
                </span>
              </div>
            </div>

              <div className={`flex shrink-0 items-center gap-2.5 sm:gap-3 ${isMember ? "max-lg:contents" : ""}`}>
              <div className="relative flex h-11 shrink-0 items-center rounded-full text-white/80 transition hover:bg-white/5 focus-within:ring-2 focus-within:ring-cyan-100/80">
                <Globe2 className="pointer-events-none absolute left-3 h-4 w-4" aria-hidden="true" />
                <span className="pointer-events-none pl-9 pr-8 text-sm font-medium sm:hidden" aria-hidden="true">{locale.toUpperCase()}</span>
                <select
                  aria-label={t("global.language", "Language")}
                  value={locale}
                  onChange={(event) => {
                    const code = event.target.value;
                    if (locale === code) return;
                    document.cookie = `qa_locale=${code}; path=/; max-age=31536000; samesite=lax`;
                    document.cookie = "qa_locale_preference=manual; path=/; max-age=31536000; samesite=lax";
                    window.location.assign(toLocalePath("/", code));
                  }}
                  className="absolute inset-0 h-11 w-full cursor-pointer appearance-none rounded-full bg-transparent opacity-0 focus:outline-none sm:static sm:pl-9 sm:pr-8 sm:text-sm sm:font-medium sm:opacity-100"
                >
                  {getPublishedLocales().map((language) => (
                    <option key={language.code} value={language.code} lang={language.code} className="bg-[#0b1020] text-white">{language.nativeName}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-white/60" aria-hidden="true" />
              </div>
              <div data-home-member-controls={isMember ? "true" : undefined} className={isMember ? "contents max-lg:flex max-lg:w-full max-lg:flex-wrap max-lg:items-center max-lg:gap-2" : "contents"}>
              <a
                data-home-support
                href="#support-queeratlas"
                onClick={() => trackHomeAction("donate_anchor", "support-queeratlas", { placement: "header" })}
                className="qa-action hidden h-10 items-center gap-1.5 rounded-full border border-fuchsia-200/22 bg-fuchsia-200/[0.08] px-3.5 text-xs font-semibold text-fuchsia-100/88 transition hover:border-fuchsia-200/45 hover:bg-fuchsia-200/[0.14] hover:text-fuchsia-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-200/55 xl:inline-flex"
              >
                <Heart size={13} aria-hidden="true" />
                {t("home.support", "Support")}
              </a>
              {isMember && (
                <div className={`qa-eyebrow min-w-0 max-w-full items-center gap-1.5 text-white/76 ${fieldGuide ? "!hidden" : ""} ${assignments.length ? "inline-flex" : "hidden sm:inline-flex"}`}>
                  <span className="truncate">{memberProfile?.displayName || memberName || "Alias"}</span>
                  {[...new Set(assignments.map(item => item.role))].map(role => <AmbassadorBadge key={role} role={role} />)}
                  {memberProfile?.pronouns && <span className="hidden sm:inline"> · {memberProfile.pronouns}</span>}
                </div>
              )}

              {isMember && fieldGuide && <HomeAccountMenu name={memberProfile?.displayName || memberName || "Alias"} pronouns={memberProfile?.pronouns} assignments={assignments} locale={locale} isAdmin={isAdmin} adminLabel={t("home.admin", "Admin")} onSignOut={handleHeaderSignOut} isSigningOut={isSigningOut} signOutLabel={isSigningOut ? t("home.signingOut", "Signing out...") : t("home.signOut", "Sign out")} />}

              {!isMember ? (
                <>
                <button
                  aria-label={t("home.joinFree", "Join Queer Atlas for free")}
                  onClick={() => openSignup("/", "signup", "hero_join")}
                  className="qa-action inline-flex h-11 shrink-0 items-center justify-center rounded-full border border-[#f2d997]/65 bg-[#d8b678] px-5 text-sm font-bold tracking-[-0.01em] text-[#17121c] transition-colors hover:bg-[#e7c67f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2d997] focus-visible:ring-offset-4 focus-visible:ring-offset-[#0b1020] sm:h-12 sm:px-6 sm:text-[15px]"
                >
                  {t("home.joinFree", "Join free")}
                </button>
                </>
              ) : (
                <>
                <button
                  data-home-atlas
                  onClick={() => router.push(toLocalePath("/favorites", locale))}
                  className="qa-action qa-action-strong inline-flex h-10 items-center justify-center rounded-full border border-fuchsia-200/48 bg-[linear-gradient(135deg,rgba(232,121,249,0.32),rgba(99,102,241,0.22),rgba(14,10,20,0.95))] px-4 text-sm font-semibold text-white transition hover:border-fuchsia-200/70"
                >
                  {t("home.yourAtlas", "Your Atlas")}
                </button>
                <AssignmentLink assignments={assignments} label={fieldGuide ? homeHeaderCopy(locale).workspace : undefined} className={fieldGuide ? heroStyles.workspace : undefined} />
                  {isAdmin && (
                  <button
                    data-home-admin
                    onClick={() => router.push("/admin")}
                    className="qa-action hidden h-10 items-center justify-center rounded-full border border-cyan-200/34 bg-cyan-200/14 px-4 text-sm font-medium text-cyan-100 transition hover:border-cyan-200/54 sm:inline-flex"
                  >
                  {t("home.admin", "Admin")}
                  </button>
                  )}
                </>
              )}

              {isMember && (
                <button
                  data-home-signout
                  disabled={isSigningOut}
                  onClick={handleHeaderSignOut}
                  className={`qa-action inline-flex h-10 items-center justify-center rounded-full border border-white/14 bg-white/[0.02] px-4 text-sm font-medium text-white/70 transition hover:border-white/28 hover:text-white disabled:cursor-wait disabled:opacity-60 ${fieldGuide ? "!hidden" : ""}`}
                >
                  {isSigningOut ? t("home.signingOut", "Signing out...") : t("home.signOut", "Sign out")}
                </button>
              )}
              </div>
            </div>
          </div>

          <div data-home-layout className={fieldGuide ? "grid flex-1 items-center gap-4 lg:grid-cols-[0.9fr_1.1fr]" : "lg:flex lg:flex-1 lg:items-center"}>
            <section data-home-intro className="w-full pb-1 lg:pb-10 lg:pt-8 xl:pt-12">
              <div className="hidden items-center gap-2.5 sm:gap-3 lg:hidden">
                <Image
                  src="/queer-atlas-logo.png"
                  alt="Queer Atlas logo"
                  width={56}
                  height={56}
                  priority
                  className="h-10 w-10 shrink-0 sm:h-12 sm:w-12"
                />
                <div className="qa-display !text-left text-xl font-semibold tracking-[-0.025em] sm:text-2xl">
                    <span className="text-white">Queer</span>{" "}
                    <span className="bg-gradient-to-r from-[#88d9d4] via-[#d7c0ff] to-[#f5a9c6] bg-clip-text text-transparent">
                      Atlas
                    </span>
                </div>
              </div>

              {!fieldGuide && <p className={`qa-eyebrow mt-5 !text-left text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-100/72 sm:mt-10 sm:text-[11px] ${isMember ? "max-lg:mt-4!" : ""}`}>
                {t("home.whereverYouAre", "Wherever you are")}
              </p>}
              {!fieldGuide && locale === "es" ? (
                <p className="mt-3 max-w-[48ch] !text-left text-sm font-medium leading-6 text-cyan-50/88 sm:text-base">
                  Queer Atlas en español: ciudades LGBTQ+, lugares seguros, eventos y vida nocturna queer.
                </p>
              ) : null}
              <h1 className="qa-display qa-h1 mt-3 max-w-[12ch] !text-left text-[2.85rem] font-bold leading-[0.94] tracking-[-0.052em] text-white [hyphens:none] sm:text-[4.9rem] lg:text-[5.5rem] xl:text-[6.35rem]">
                {t("home.findYourQueerWorld", "Find your queer world.")}
              </h1>
              {fieldGuide ? <p className="qa-lead mt-4 max-w-[44ch] !text-left text-white/80">{t("fieldGuide.hero", "Find queer places, events and local travel advice by city.")}</p> : <>
              <p className="mt-4 !text-left text-sm font-medium leading-6 text-[#d8b678] sm:mt-5 sm:text-base">
                {t("home.livingAtlas", "A living atlas, built together.")}
              </p>
              <p className="qa-lead mt-2 max-w-[48ch] !text-left text-[0.95rem] leading-[1.5] tracking-[-0.005em] text-white/76 [hyphens:none] sm:mt-3 sm:text-[1.18rem]">
                <span className="sm:hidden">{t("home.heroShort", "Places, events, safety and local queer knowledge — wherever you land.")}</span>
                <span className="hidden sm:inline">{t("home.heroLong", "Know where to go, what’s happening, how it feels, and what locals actually say — wherever you land.")}</span>
              </p>
              </>}
              {isDataLoading && (
                <p role="status" aria-live="polite" className="mt-3 text-xs text-white/55">{t("home.loadingLiveData", "Loading live atlas data...")}</p>
              )}
              {dataError && (
                <div role="alert" className="mt-3 inline-flex items-center gap-3 rounded-xl border border-rose-300/20 bg-rose-300/8 px-3 py-2 text-xs text-rose-100">
                  <span>{dataError}</span>
                  <button
                    type="button"
                    onClick={() => loadHomeData({ forceRefresh: true })}
                    className="qa-action rounded-full border border-rose-200/25 bg-rose-200/10 px-3 py-1 text-[11px] text-rose-100 transition hover:border-rose-200/40"
                  >
                    Retry
                  </button>
                </div>
              )}

              <div data-home-search className="relative z-20 mt-5 w-full max-w-[44rem] sm:mt-7">
              <div data-home-search-panel className="relative w-full sm:rounded-[28px] sm:border sm:border-cyan-100/18 sm:bg-[linear-gradient(180deg,rgba(13,20,31,0.76),rgba(7,12,22,0.68))] sm:p-4 sm:shadow-[0_18px_48px_rgba(0,3,12,0.32),inset_0_1px_0_rgba(255,255,255,0.09)] sm:backdrop-blur-lg">
                <form action={toLocalePath("/search", locale)} method="get" onSubmit={submitHomeSearch} className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                  <div className="relative min-w-0 flex-1">
                    <Search
                      className="absolute left-4 top-1/2 -translate-y-1/2 max-sm:z-10 max-sm:pointer-events-none text-white/75 sm:text-white/38"
                      size={17}
                      aria-hidden="true"
                    />

                    <input
                      type="search"
                      aria-label={t("home.searchLabel", "Search cities, venues, and events")}
                      autoComplete="off"
                      name="q"
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setResults([]);
                        setSearchState(event.target.value.trim().length < 2 ? "idle" : "loading");
                        setShowResults(true);
                      }}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        event.currentTarget.form.requestSubmit();
                      }}
                      onFocus={() => setShowResults(true)}
                      placeholder={t("home.searchPlaceholder", "Search a city, venue or event")}
                      className="h-12 w-full rounded-[21px] border border-white/13 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.025))] py-0 pl-11 pr-4 text-[15px] leading-none text-white outline-none backdrop-blur placeholder:text-white/72 sm:placeholder:text-white/42 focus:border-cyan-300/48 focus:ring-2 focus:ring-cyan-300/22 sm:h-[52px] sm:text-base"
                    />
                  </div>

                  <button
                    type="submit"
                    className="qa-action qa-action-strong h-12 w-full shrink-0 rounded-full border border-cyan-100/72 bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-200 px-4 text-sm font-semibold text-black transition hover:scale-[1.01] sm:h-[52px] sm:w-auto sm:px-5"
                  >
                    {t("home.exploreAtlas", "Explore the atlas")}
                  </button>
                </form>

                  {showResults && results.length > 0 && (
                    <div aria-label={t("home.instantResults", "Instant search results")} className="absolute inset-x-0 top-12 z-[70] mt-1 w-auto max-h-[55vh] overflow-y-auto overflow-x-hidden rounded-[20px] border border-white/12 bg-[linear-gradient(180deg,rgba(15,15,17,0.98),rgba(11,11,13,0.97))] shadow-[0_24px_72px_rgba(0,0,0,0.48)] backdrop-blur-xl sm:inset-x-auto sm:top-full sm:mt-3 sm:w-full sm:max-h-[360px] sm:rounded-[24px] lg:max-h-[560px]">
                      {results.map((result) => (
                        <div
                          key={`${result.type}-${result.id}`}
                          className="border-b border-white/6 transition last:border-b-0 hover:bg-white/6"
                        >
                          <div className="flex items-stretch justify-between gap-2">
                            <button
                              type="button"
                              aria-label={`Open ${result.name}`}
                              onClick={() => {
                                setShowResults(false);
                                trackKpiEvent("home_search_result_opened", {
                                  city: String(result?.city || result?.name || ""),
                                  targetType: result.type,
                                  targetId: String(result.id || ""),
                                  meta: { position: results.indexOf(result) + 1 },
                                });
                                openResult(result);
                              }}
                              className="min-w-0 flex-1 px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-300/45"
                            >
                              <span className="rounded-full border border-white/12 bg-white/8 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-white/55">
                                {result.type}
                              </span>
                              <p className="mt-2 font-medium text-white">{result.name}</p>
                              <p className="mt-1 text-xs uppercase tracking-[0.18em] text-white/45">
                                {getResultMeta(result)}
                              </p>
                            </button>

                            {result.type !== "city" && (
                              <button
                                type="button"
                                aria-label={`${isSavedResult(result) ? "Remove" : "Save"} ${result.name}`}
                                onClick={() => saveResult(result)}
                                className={`qa-action my-auto mr-4 shrink-0 rounded-full border px-3 py-1 text-xs transition ${
                                  isSavedResult(result)
                                    ? "border-rose-300/25 bg-rose-300/10 text-rose-100"
                                    : "border-white/10 bg-white/5 text-white/65 hover:border-rose-300/25 hover:text-rose-100"
                                }`}
                              >
                                {isSavedResult(result) ? "Saved" : "Save"}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {showResults && query.trim().length >= 2 && results.length === 0 && (
                    <div role="status" aria-live="polite" className="absolute inset-x-0 top-12 z-[70] mt-1 rounded-[20px] border border-white/12 bg-[linear-gradient(180deg,rgba(15,15,17,0.98),rgba(11,11,13,0.97))] px-5 py-4 text-sm text-white/60 shadow-[0_24px_72px_rgba(0,0,0,0.48)] backdrop-blur-xl sm:inset-x-auto sm:top-full sm:mt-3 sm:w-full sm:rounded-[24px]">
                      {searchState === "loading"
                        ? ({ en: "Searching…", de: "Suche läuft…", fr: "Recherche en cours…", es: "Buscando…" }[locale] || "Searching…")
                        : searchState === "error"
                          ? ({ en: "Search is temporarily unavailable. Press Explore to try full search.", de: "Die Suche ist vorübergehend nicht verfügbar. Öffne die vollständige Suche.", fr: "La recherche est temporairement indisponible. Ouvrez la recherche complète.", es: "La búsqueda no está disponible temporalmente. Abre la búsqueda completa." }[locale])
                          : searchState === "partial"
                            ? ({ en: "Some listings could not load. Press Explore to try again.", de: "Einige Einträge konnten nicht geladen werden. Versuche die vollständige Suche.", fr: "Certaines annonces sont indisponibles. Ouvrez la recherche complète.", es: "Algunos resultados no se han cargado. Abre la búsqueda completa." }[locale])
                            : ({ en: "No instant matches yet. Press Explore for full search.", de: "Keine direkten Treffer. Öffne die vollständige Suche.", fr: "Aucun résultat immédiat. Ouvrez la recherche complète.", es: "Sin coincidencias inmediatas. Abre la búsqueda completa." }[locale])}
                    </div>
                  )}

                {<div data-home-stats className="mt-3 flex items-center divide-x divide-white/10 border-t border-white/10 px-1 pt-3">
                  <div className="min-w-0 flex-1 px-2 text-center sm:px-3">
                    <p className="tabular-nums !text-center text-sm font-semibold leading-none text-white/92 sm:text-base">{countryCountDisplay}</p>
                    <p className="mt-1 !text-center text-[11px] uppercase tracking-[0.03em] whitespace-nowrap text-white/58">{t("home.countries", "Countries")}</p>
                  </div>
                  <div className="min-w-0 flex-1 px-2 text-center sm:px-3">
                    <p className="tabular-nums !text-center text-sm font-semibold leading-none text-white/92 sm:text-base">{cityCountDisplay}</p>
                    <p className="mt-1 !text-center text-[11px] uppercase tracking-[0.03em] whitespace-nowrap text-white/58">{t("home.cities", "Cities")}</p>
                  </div>
                  <div className="min-w-0 flex-1 px-2 text-center sm:px-3">
                    <p className="tabular-nums !text-center text-sm font-semibold leading-none text-white/92 sm:text-base">{placeCountDisplay}</p>
                    <p className="mt-1 !text-center text-[11px] uppercase tracking-[0.03em] whitespace-nowrap text-white/58">{t("home.places", "Places")}</p>
                  </div>
                  <div className="min-w-0 flex-1 px-2 text-center sm:px-3">
                    <p className="tabular-nums !text-center text-sm font-semibold leading-none text-white/92 sm:text-base">{eventCountDisplay}</p>
                    <p className="mt-1 !text-center text-[11px] uppercase tracking-[0.03em] whitespace-nowrap text-white/58">{t("home.events", "Events")}</p>
                  </div>
                </div>}
                </div>

              </div>

              <div data-home-shortcuts>{shortcuts || <div className="mt-3 flex justify-center sm:justify-start">
                <a
                  href="#support-queeratlas"
                  onClick={() => trackHomeAction("donate_anchor", "support-queeratlas", { placement: "hero" })}
                  className="qa-action inline-flex min-h-10 items-center gap-2 rounded-full px-2 py-2 text-xs font-semibold text-fuchsia-100/78 transition hover:text-fuchsia-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-200/55"
                >
                  <Heart size={13} aria-hidden="true" />
                  {t("home.supportIndependent", "Help keep QueerAtlas independent")}
                  <span aria-hidden="true">→</span>
                </a>
              </div>}</div>

            </section>
            {fieldGuide && <div className={heroStyles.globe} aria-hidden="true" />}
          </div>
            </div>
          </section>

          <HomeDiscoverySection discoveryCards={discoveryCards} />

          {!fieldGuide && <>{membership}{donation}</>}
          {showDeferredSections ? (
            <HomeDeferredSections
              discoveryCards={discoveryCards}
              showDiscovery={false}
              fieldGuide={fieldGuide}
              membership={membership}
              donation={donation}
              livePulseCards={livePulseCards}
              localContext={{
                city: focusedCity,
                cityOptions,
                source: homeFocusSource,
              }}
              onLocalCityChange={handleHomeFocusCityChange}
              participationActions={participationActions}
              isMember={isMember}
              onEditorialAction={(destination) => trackHomeAction("editorial_trust", destination)}
              contactSlot={
                <HomeContactSection
                  className="h-full"
                  embedded
                  isMember={isMember}
                  defaultName={String(memberProfile?.displayName || memberName || "")}
                  onAnalyticsEvent={(action, meta) => trackKpiEvent(`home_${action}`, { meta })}
                />
              }
              evidenceSlot={
                <HomeVenueIntelligence
                  venue={featuredVenue}
                  onOpen={() => trackHomeAction("venue_intelligence", "place_detail", {
                    city: String(featuredVenue?.city || ""),
                  })}
                  onContextOpen={(href) => trackHomeAction("global_context", href)}
                />
              }
            />
          ) : (
            <div className="mt-12 hidden h-[460px] rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.01))] sm:block" />
          )}

        </div>
      </div>

            {showSignup || isPasswordRecovery ? (
              <HomeAuthModal
        showSignup={showSignup || isPasswordRecovery}
        setShowSignup={setShowSignup}
        authMode={isPasswordRecovery ? "reset" : authMode}
        onCancelPasswordRecovery={cancelPasswordRecovery}
        setAuthMode={setAuthMode}
        authMessage={authMessage}
        setAuthMessage={setAuthMessage}
        authLoading={authLoading}
        setAuthLoading={setAuthLoading}
        emailInput={emailInput}
        setEmailInput={setEmailInput}
        passwordInput={passwordInput}
        setPasswordInput={setPasswordInput}
        showSigninPassword={showSigninPassword}
        setShowSigninPassword={setShowSigninPassword}
        pendingEmailConfirmation={pendingEmailConfirmation}
        setPendingEmailConfirmation={setPendingEmailConfirmation}
        resetPasswordInput={resetPasswordInput}
        setResetPasswordInput={setResetPasswordInput}
        resetPasswordConfirmInput={resetPasswordConfirmInput}
        setResetPasswordConfirmInput={setResetPasswordConfirmInput}
        showSignupPassword={showSignupPassword}
        setShowSignupPassword={setShowSignupPassword}
        showSignupConfirmPassword={showSignupConfirmPassword}
        setShowSignupConfirmPassword={setShowSignupConfirmPassword}
        showResetPassword={showResetPassword}
        setShowResetPassword={setShowResetPassword}
        showResetConfirmPassword={showResetConfirmPassword}
        setShowResetConfirmPassword={setShowResetConfirmPassword}
        signupForm={signupForm}
        setSignupForm={setSignupForm}
        signInWithGoogle={signInWithGoogle}
        signInWithEmail={signInWithEmail}
        signInWithPassword={signInWithPassword}
        signUpWithPassword={signUpWithPassword}
        resetPasswordForEmail={resetPasswordForEmail}
        updatePassword={updatePassword}
        updateMemberProfile={updateMemberProfile}
        trackKpiEvent={trackKpiEvent}
        writeLocalValue={writeLocalValue}
        postLoginTarget={authReturnTarget}
        pendingSignupProfileKey={PENDING_SIGNUP_PROFILE_KEY}
      />
            ) : null}
      {showSaved && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div className="rounded-full border border-white/10 bg-white px-4 py-2 text-sm font-medium text-black shadow-[0_18px_50px_rgba(255,255,255,0.18)]">
            Saved
          </div>
        </div>
      )}
      {showMemberWelcome && !isPasswordRecovery ? <MemberWelcomeModal
        onExplore={() => completeMemberWelcome("/cities")}
        onProfile={() => completeMemberWelcome("/favorites?tab=about")}
        onLater={() => completeMemberWelcome("/")}
      /> : null}
    </main>
  );
}


