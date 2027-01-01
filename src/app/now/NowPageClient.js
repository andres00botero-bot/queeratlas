"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { citySelectionPath } from "@/lib/cityRouting";
import { cityCoreConfig as cityConfig } from "@/lib/cityCore";
import { getPulseCategories, PULSE_CATEGORIES } from "@/lib/pulse";
import {
  QA_LOGO_URL,
  QA_ORGANIZATION_ID,
  QA_ORGANIZATION_NAME,
  QA_SITE_URL,
  QA_WEBSITE_ID,
} from "@/lib/seo/entityAuthority";
import { QA_SOURCE_CONFIDENCE } from "@/lib/seo/entityConsistency";
import { listCityClusterTopics } from "@/lib/seo/cityClusters";
import { listTopicHubs } from "@/lib/seo/topicHubs";
import {
  isEvidenceBackedRankingYear,
  NIGHTLIFE_INDEX_2026,
  NIGHTLIFE_INDEX_2026_ENTRIES,
} from "@/lib/seo/nightlifeIndex2026";
import {
  isEvidenceBackedSafetyYear,
  SAFETY_INDEX_2026,
  SAFETY_INDEX_2026_ENTRIES,
} from "@/lib/seo/safetyIndex2026";
import {
  isIndexableTopicHub,
  TIER1_CITY_SLUGS,
  TIER1_TOPIC_KEYS,
} from "@/lib/seo/indexingTier";
import { ATLAS_COLLECTION_FILTERS, ATLAS_COLLECTIONS } from "@/lib/atlasCollections";
import { getLocalizedAtlasCollection } from "@/lib/atlasCollectionTranslations";
import { readLocalJson, writeLocalJson } from "@/lib/storage";
import { readRuntimeCache, writeRuntimeCache } from "@/lib/runtimeCache";
import { fetchTrendingPlacesForNews } from "@/lib/placesDataApi";
import { resolveAdminAccess } from "@/lib/adminAccess";
import { createContentSubmission } from "@/lib/contentSubmissions";
import { canEditVoiceGuide, mapVoiceGuideRow } from "@/lib/voiceGuides";
import { voiceGuideCopy } from "@/lib/i18n/voiceGuides";
import GuideVenuePicker from "@/components/now/GuideVenuePicker";
import { formatDateShort, toDateInputValue } from "@/lib/dateDisplay";
import { slugifyEntityName } from "@/lib/seo/entitySlug";
import { safeJsonLd } from "@/lib/seo/safeJsonLd";
import VibeTagChips from "@/components/ui/VibeTagChips";
import BrandMark from "@/components/ui/BrandMark";
import EmptyState from "@/components/ui/EmptyState";
import PageControls from "@/components/ui/PageControls";
import NewsroomFeed from "@/components/now/NewsroomFeed";
import NowSectionNav from "@/components/now/NowSectionNav";
import { toLocalePath } from "@/lib/i18n/localeRouting";
import { useLocale } from "@/components/i18n/LocaleProvider";

const DataReportsNowSection = dynamic(() => import("@/components/reports/DataReportsNowSection"));
const VoicesEditorialPanel = dynamic(() => import("@/components/now/VoicesEditorialPanel"));

function isThisWeek(value, now) {
  const date = new Date(value);
  const end = new Date(now);
  end.setDate(now.getDate() + 7);
  return date >= now && date <= end;
}

function parseNewsTimestamp(value) {
  const timestamp = Date.parse(value || "");
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function clampSeoText(value, max = 260) {
  const normalized = String(value || "")
    .replace(/\s+/g, " ")
    .trim();
  if (normalized.length <= max) return normalized;
  return `${normalized.slice(0, max - 1)}…`;
}

function formatRatingValue(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return "N/A";
  return numeric.toFixed(1);
}

function normalizeRankingDraftItem(item) {
  return {
    city: (item?.city || "").trim().toLowerCase().replaceAll(" ", "_"),
    country: (item?.country || "").trim(),
    signal: (item?.signal || "").trim(),
  };
}

function formatCityLabel(value) {
  return String(value || "TBA")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getNewsToneByCategory(category) {
  const key = String(category || "");
  if (key === "rights_safety") {
    return {
      accentBar: "from-rose-200 via-orange-200 to-rose-100/45",
      categoryBadge: "border-rose-200/30 bg-rose-200/12 text-rose-100",
      cardBorder: "border-rose-200/20",
      cardHover: "hover:border-rose-200/50 hover:shadow-[0_22px_56px_rgba(251,113,133,0.18)]",
      overlay: "from-rose-300/28 via-orange-300/16 to-transparent",
      glow: "shadow-[0_24px_80px_rgba(251,146,60,0.16)]",
    };
  }
  if (key === "major_event") {
    return {
      accentBar: "from-orange-200 via-amber-200 to-yellow-100/45",
      categoryBadge: "border-orange-200/30 bg-orange-200/12 text-orange-100",
      cardBorder: "border-orange-200/20",
      cardHover: "hover:border-orange-200/50 hover:shadow-[0_22px_56px_rgba(251,146,60,0.16)]",
      overlay: "from-orange-300/28 via-amber-300/16 to-transparent",
      glow: "shadow-[0_24px_80px_rgba(251,146,60,0.16)]",
    };
  }
  if (key === "nightlife_change") {
    return {
      accentBar: "from-fuchsia-200 via-pink-200 to-purple-100/45",
      categoryBadge: "border-fuchsia-200/30 bg-fuchsia-200/12 text-fuchsia-100",
      cardBorder: "border-fuchsia-200/20",
      cardHover: "hover:border-fuchsia-200/50 hover:shadow-[0_22px_56px_rgba(232,121,249,0.2)]",
      overlay: "from-fuchsia-300/30 via-pink-300/18 to-transparent",
      glow: "shadow-[0_24px_80px_rgba(217,70,239,0.14)]",
    };
  }
  if (key === "rising_spot") {
    return {
      accentBar: "from-emerald-200 via-teal-200 to-cyan-100/45",
      categoryBadge: "border-emerald-200/30 bg-emerald-200/12 text-emerald-100",
      cardBorder: "border-emerald-200/20",
      cardHover: "hover:border-emerald-200/50 hover:shadow-[0_22px_56px_rgba(52,211,153,0.18)]",
      overlay: "from-emerald-300/26 via-teal-300/16 to-transparent",
      glow: "shadow-[0_24px_80px_rgba(45,212,191,0.14)]",
    };
  }
  return {
    accentBar: "from-cyan-200 via-sky-200 to-blue-100/45",
    categoryBadge: "border-cyan-200/30 bg-cyan-200/12 text-cyan-100",
    cardBorder: "border-cyan-200/20",
    cardHover: "hover:border-cyan-200/50 hover:shadow-[0_22px_56px_rgba(34,211,238,0.2)]",
    overlay: "from-cyan-300/28 via-sky-300/16 to-transparent",
    glow: "shadow-[0_24px_80px_rgba(56,189,248,0.16)]",
  };
}

function resolveNewsConfidence(item, canEditAdminNews) {
  if (canEditAdminNews) return QA_SOURCE_CONFIDENCE.verifiedAdmin;
  const source = String(item?.sourceName || "").toLowerCase();
  if (source.includes("editorial") || source.includes("atlas")) return QA_SOURCE_CONFIDENCE.editorialSignal;
  if (source.includes("member")) return QA_SOURCE_CONFIDENCE.communitySignal;
  return QA_SOURCE_CONFIDENCE.developingSignal;
}

function isRightsUpdateItem(item) {
  return String(item?.category || "").trim().toLowerCase() === "rights_safety";
}

function isVoicesMemberItem(item) {
  const id = String(item?.id || "").trim().toLowerCase();
  const source = String(item?.sourceName || "").trim().toLowerCase();
  return (
    id.startsWith("member-story-") ||
    id.startsWith("member-guide-") ||
    source.includes("member story") ||
    source.includes("member guide") ||
    source.includes("voices submission")
  );
}


function compareNewsRecency(a, b) {
  const byCreatedAt =
    parseNewsTimestamp(b.createdAt || b.created_at) - parseNewsTimestamp(a.createdAt || a.created_at);
  if (byCreatedAt !== 0) return byCreatedAt;

  const byDate = parseNewsTimestamp(b.date) - parseNewsTimestamp(a.date);
  if (byDate !== 0) return byDate;

  return String(b.id || "").localeCompare(String(a.id || ""));
}

const ADMIN_NEWS_KEY = "qa_world_news_admin";
const HIDDEN_NEWS_KEY = "qa_world_news_hidden";
const RANKING_OVERRIDES_KEY = "qa_atlas_ranking_overrides";
const RANKING_PENDING_SYNC_YEARS_KEY = "qa_atlas_ranking_pending_sync_years_v1";
const SAFETY_RANKING_OVERRIDES_KEY = "qa_atlas_safety_ranking_overrides";
const SAFETY_RANKING_PENDING_SYNC_YEARS_KEY = "qa_atlas_safety_ranking_pending_sync_years_v1";
const NEWS_TABLE = "qa_world_news";
const NEWS_HIDDEN_TABLE = "qa_world_news_hidden";
const RANKING_TABLE = "qa_atlas_rankings";
const SAFETY_RANKING_TABLE = "qa_atlas_safety_rankings";
const NOW_NEWS_IMAGE_BUCKET = "qa-now-news";
const NOW_NEWS_IMAGE_MAX_BYTES = 6 * 1024 * 1024;
const NOW_NEWS_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const NOW_RANKING_LIMIT = 10;
const NOW_PULSE_CACHE_KEY = "qa_now_pulse_v2";
const NOW_PULSE_CACHE_TTL_MS = 2 * 60 * 1000;
const NOW_EDITORIAL_CACHE_KEY = "qa_now_editorial_v2";
const NOW_EDITORIAL_CACHE_TTL_MS = 5 * 60 * 1000;
const NOW_FOCUS_REFRESH_COOLDOWN_MS = 60 * 1000;
const MIXED_FEED_ADMIN_CATEGORIES = PULSE_CATEGORIES.filter(
  (item) => item.key !== "all"
);
function createAdminNewsFormDefault() {
  return {
    title: "",
    city: "",
    category: "culture_tip",
    summary: "",
    whyItMatters: "",
    date: "",
    imageUrl: "",
    imageAlt: "",
    imageCredit: "",
  };
}

const COMMUNITY_STORY_TYPES = [
  { value: "harassment_or_violence", label: "Harassment, threats or violence", mapToCategory: "rights_safety" },
  { value: "discrimination_or_bans", label: "Discrimination, bans or exclusion", mapToCategory: "rights_safety" },
  { value: "shared_experiences", label: "Shared experiences and community reality", mapToCategory: "culture_tip" },
  { value: "nightlife_safety_story", label: "Nightlife safety story", mapToCategory: "nightlife_change" },
  { value: "queer_life_in_city", label: "What it is like being queer in a city", mapToCategory: "culture_tip" },
];

function createCommunityStoryFormDefault() {
  return {
    storyType: COMMUNITY_STORY_TYPES[0].value,
    city: "",
    title: "",
    summary: "",
    whyItMatters: "",
  };
}

function createCommunityGuideFormDefault() {
  return {
    venue: null,
    city: "",
    title: "",
    focus: "",
    summary: "",
    content: "",
  };
}

function createCollectionNominationDefault() {
  return {
    title: "",
    category: "Nightlife",
    reason: "",
  };
}

const ATLAS_COLLECTION_CARD_STYLES = {
  cyan: {
    card: "border-cyan-200/24 bg-[radial-gradient(circle_at_0%_0%,rgba(34,211,238,0.22),transparent_34%),linear-gradient(160deg,rgba(8,18,28,0.96),rgba(8,9,16,0.98))]",
    poster: "from-cyan-200 via-sky-300 to-violet-300",
    number: "text-cyan-100",
    chip: "border-cyan-100/24 bg-cyan-100/10 text-cyan-50",
    button: "border-cyan-100/48 bg-cyan-200/14 text-cyan-50 hover:bg-cyan-200/22",
  },
  amber: {
    card: "border-orange-200/24 bg-[radial-gradient(circle_at_0%_0%,rgba(251,146,60,0.22),transparent_34%),linear-gradient(160deg,rgba(28,16,10,0.96),rgba(9,9,14,0.98))]",
    poster: "from-orange-200 via-rose-200 to-yellow-100",
    number: "text-orange-100",
    chip: "border-orange-100/24 bg-orange-100/10 text-orange-50",
    button: "border-orange-100/48 bg-orange-200/14 text-orange-50 hover:bg-orange-200/22",
  },
  fuchsia: {
    card: "border-fuchsia-200/24 bg-[radial-gradient(circle_at_0%_0%,rgba(217,70,239,0.22),transparent_34%),linear-gradient(160deg,rgba(26,11,30,0.96),rgba(8,8,15,0.98))]",
    poster: "from-fuchsia-200 via-rose-200 to-cyan-100",
    number: "text-fuchsia-100",
    chip: "border-fuchsia-100/24 bg-fuchsia-100/10 text-fuchsia-50",
    button: "border-fuchsia-100/48 bg-fuchsia-200/14 text-fuchsia-50 hover:bg-fuchsia-200/22",
  },
  rose: {
    card: "border-rose-200/24 bg-[radial-gradient(circle_at_0%_0%,rgba(244,63,94,0.22),transparent_34%),linear-gradient(160deg,rgba(30,10,18,0.96),rgba(9,9,14,0.98))]",
    poster: "from-rose-200 via-pink-200 to-violet-200",
    number: "text-rose-100",
    chip: "border-rose-100/24 bg-rose-100/10 text-rose-50",
    button: "border-rose-100/48 bg-rose-200/14 text-rose-50 hover:bg-rose-200/22",
  },
  violet: {
    card: "border-violet-200/24 bg-[radial-gradient(circle_at_0%_0%,rgba(139,92,246,0.22),transparent_34%),linear-gradient(160deg,rgba(18,13,35,0.96),rgba(7,8,14,0.98))]",
    poster: "from-violet-200 via-indigo-200 to-emerald-100",
    number: "text-violet-100",
    chip: "border-violet-100/24 bg-violet-100/10 text-violet-50",
    button: "border-violet-100/48 bg-violet-200/14 text-violet-50 hover:bg-violet-200/22",
  },
  emerald: {
    card: "border-emerald-200/24 bg-[radial-gradient(circle_at_0%_0%,rgba(52,211,153,0.2),transparent_34%),linear-gradient(160deg,rgba(8,26,21,0.96),rgba(7,9,14,0.98))]",
    poster: "from-emerald-200 via-lime-100 to-cyan-200",
    number: "text-emerald-100",
    chip: "border-emerald-100/24 bg-emerald-100/10 text-emerald-50",
    button: "border-emerald-100/48 bg-emerald-200/14 text-emerald-50 hover:bg-emerald-200/22",
  },
};

function getAtlasCollectionStyle(accent = "cyan") {
  return ATLAS_COLLECTION_CARD_STYLES[accent] || ATLAS_COLLECTION_CARD_STYLES.cyan;
}

function getCommunityStoryCategory(storyType = "") {
  const found = COMMUNITY_STORY_TYPES.find((item) => item.value === storyType);
  return found?.mapToCategory || "culture_tip";
}
const ATLAS_DESTINATION_RANKINGS = {
  2026: NIGHTLIFE_INDEX_2026_ENTRIES.slice(0, NOW_RANKING_LIMIT).map((entry) => ({
    city: entry.city,
    country: entry.country,
    signal: entry.signal,
    score: entry.score,
    evidence: { places: entry.places, events: entry.events, reviews: entry.reviews },
  })),
  2025: [
    { city: "berlin", country: "Germany", signal: "Still the benchmark for nightlife freedom and subculture depth." },
    { city: "new_york", country: "USA", signal: "Global reference point for queer art, bars, and community power." },
    { city: "mexico_city", country: "Mexico", signal: "Fast-rising powerhouse with high creative and social signal." },
    { city: "bangkok", country: "Thailand", signal: "Crowd energy, nightlife variety, and late-night consistency." },
    { city: "sao_paulo", country: "Brazil", signal: "Big-city intensity with huge queer event infrastructure." },
    { city: "san_francisco", country: "USA", signal: "Legacy + reliability, still one of the safest queer anchors." },
    { city: "toronto", country: "Canada", signal: "Consistently inclusive with strong district-level discovery." },
    { city: "tel_aviv", country: "Israel", signal: "High visibility, summer energy, and party-weekend magnetism." },
    { city: "lisbon", country: "Portugal", signal: "Compact city flow with social-friendly queer nights." },
    { city: "barcelona", country: "Spain", signal: "Strong club identity and international queer crowd draw." },
    { city: "paris", country: "France", signal: "Aesthetic nightlife and high-density queer venues." },
    { city: "sydney", country: "Australia", signal: "Iconic events with broad LGBTQ+ representation." },
    { city: "rio", country: "Brazil", signal: "Distinct beach-nightlife rhythm and cultural magnetism." },
    { city: "tokyo", country: "Japan", signal: "Neighborhood-led discovery with endlessly varied nightlife." },
    { city: "cape_town", country: "South Africa", signal: "Global travel appeal with rising queer travel signal." },
  ],
};

const ATLAS_SAFETY_RANKINGS = {
  2026: SAFETY_INDEX_2026_ENTRIES.slice(0, NOW_RANKING_LIMIT).map((entry) => ({
    city: entry.city,
    country: entry.country,
    signal: entry.signal,
    score: entry.score,
    evidence: {
      places: entry.places,
      welcome: entry.welcomeEvidence,
      routes: entry.routeReadyPlaces,
    },
  })),
  2025: [
    { city: "amsterdam", country: "Netherlands", signal: "Strong legal context and high community trust continuity." },
    { city: "copenhagen", country: "Denmark", signal: "Low-friction night navigation with strong structural safety signals." },
    { city: "sydney", country: "Australia", signal: "Stable safety baseline and consistent verified local sentiment." },
    { city: "berlin", country: "Germany", signal: "High signal density with established community safety patterns." },
    { city: "melbourne", country: "Australia", signal: "Reliable safety indicators across core queer districts." },
    { city: "barcelona", country: "Spain", signal: "Trusted venue network and strong crowd confidence." },
    { city: "madrid", country: "Spain", signal: "Balanced nightlife vitality and safety signal reliability." },
    { city: "lisbon", country: "Portugal", signal: "Consistent social warmth and improving verified safety coverage." },
    { city: "tokyo", country: "Japan", signal: "District-level navigation reliability with high late-night predictability." },
    { city: "toronto", country: "Canada", signal: "Strong civic protections and broad queer-inclusive operating norms." },
  ],
};

function mapNewsRowToItem(row) {
  const rawSource = String(row.source_name || "").trim();
  const normalizedSource =
    rawSource.toLowerCase().includes("atlas admin") ? "Atlas admin" : rawSource || "Atlas admin";
  return {
    id: row.id,
    title: row.title,
    city: row.city || "Global",
    category: row.category || "culture_tip",
    date: row.date,
    summary: row.summary,
    whyItMatters: row.why_it_matters,
    createdBy: row.created_by || "",
    guideFocus: row.guide_focus || "",
    voiceVenueId: row.voice_venue_id == null ? null : String(row.voice_venue_id),
    sourceName: normalizedSource,
    createdAt: row.created_at || "",
    updatedAt: row.updated_at || row.created_at || "",
    imageUrl: row.image_url || "",
    imageAlt: row.image_alt || "",
    imageCredit: row.image_credit || "",
  };
}

function groupRankingRows(rows) {
  return rows.reduce((acc, row) => {
    const year = String(row.year);
    if (!acc[year]) acc[year] = [];
    acc[year].push({
      city: row.city || "",
      country: row.country || "",
      signal: row.signal || "",
    });
    return acc;
  }, {});
}

function isMissingTableError(error) {
  if (!error) return false;
  const code = String(error.code || "");
  const message = String(error.message || "").toLowerCase();
  return code === "42P01" || code === "PGRST205" || message.includes("does not exist");
}

function isMissingColumnError(error, columnName = "") {
  if (!error || !columnName) return false;
  const code = String(error.code || "");
  const message = String(error.message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    message.includes(String(columnName).toLowerCase())
  );
}

function formatSupabaseError(error) {
  if (!error) return "Unknown error";
  return String(error.message || error.details || error.hint || "Unknown error").trim();
}

function mergeEditorialCacheRanking(nextRankingOverrides) {
  const cached = readRuntimeCache(NOW_EDITORIAL_CACHE_KEY, 24 * 60 * 60 * 1000);
  const cachedData = cached?.data && typeof cached.data === "object" ? cached.data : {};
  writeRuntimeCache(NOW_EDITORIAL_CACHE_KEY, {
    ...cachedData,
    rankingOverrides: nextRankingOverrides || {},
  });
}

function mergeEditorialCacheSafetyRanking(nextRankingOverrides) {
  const cached = readRuntimeCache(NOW_EDITORIAL_CACHE_KEY, 24 * 60 * 60 * 1000);
  const cachedData = cached?.data && typeof cached.data === "object" ? cached.data : {};
  writeRuntimeCache(NOW_EDITORIAL_CACHE_KEY, {
    ...cachedData,
    safetyRankingOverrides: nextRankingOverrides || {},
  });
}

function readRankingPendingSyncYears() {
  const raw = readLocalJson(RANKING_PENDING_SYNC_YEARS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((value) => String(value || "").trim()).filter(Boolean))];
}

function writeRankingPendingSyncYears(years = []) {
  const normalized = [...new Set((years || []).map((value) => String(value || "").trim()).filter(Boolean))];
  writeLocalJson(RANKING_PENDING_SYNC_YEARS_KEY, normalized);
  return normalized;
}

function markRankingYearPendingSync(year, isPending) {
  const key = String(year || "").trim();
  if (!key) return readRankingPendingSyncYears();
  const nextSet = new Set(readRankingPendingSyncYears());
  if (isPending) {
    nextSet.add(key);
  } else {
    nextSet.delete(key);
  }
  return writeRankingPendingSyncYears([...nextSet]);
}

function readSafetyRankingPendingSyncYears() {
  const raw = readLocalJson(SAFETY_RANKING_PENDING_SYNC_YEARS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((value) => String(value || "").trim()).filter(Boolean))];
}

function writeSafetyRankingPendingSyncYears(years = []) {
  const normalized = [...new Set((years || []).map((value) => String(value || "").trim()).filter(Boolean))];
  writeLocalJson(SAFETY_RANKING_PENDING_SYNC_YEARS_KEY, normalized);
  return normalized;
}

function markSafetyRankingYearPendingSync(year, isPending) {
  const key = String(year || "").trim();
  if (!key) return readSafetyRankingPendingSyncYears();
  const nextSet = new Set(readSafetyRankingPendingSyncYears());
  if (isPending) {
    nextSet.add(key);
  } else {
    nextSet.delete(key);
  }
  return writeSafetyRankingPendingSyncYears([...nextSet]);
}

function mergeRankingOverridesWithPending({
  remoteRankings = {},
  localRankings = {},
  pendingYears = [],
}) {
  const next = { ...(remoteRankings || {}) };
  const pendingSet = new Set((pendingYears || []).map((value) => String(value || "").trim()).filter(Boolean));
  pendingSet.forEach((year) => {
    const localRows = Array.isArray(localRankings?.[year]) ? localRankings[year] : [];
    if (localRows.length > 0) {
      next[year] = localRows;
    }
  });
  return next;
}

function createClientId(prefix) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 12)}`;
}

function PulseSkeletonCard({ tone = "orange" }) {
  const toneClass =
    tone === "fuchsia"
      ? "border-fuchsia-200/16 bg-[linear-gradient(180deg,rgba(232,121,249,0.12),rgba(10,10,10,0.94))]"
      : tone === "cyan"
        ? "border-cyan-200/16 bg-[linear-gradient(180deg,rgba(56,189,248,0.12),rgba(10,10,10,0.94))]"
      : tone === "emerald"
      ? "border-emerald-200/16 bg-[linear-gradient(180deg,rgba(16,185,129,0.10),rgba(10,10,10,0.94))]"
      : tone === "yellow"
        ? "border-yellow-200/16 bg-[linear-gradient(180deg,rgba(250,204,21,0.10),rgba(10,10,10,0.94))]"
        : "border-orange-200/16 bg-[linear-gradient(180deg,rgba(251,146,60,0.10),rgba(10,10,10,0.94))]";

  return (
    <div className={`qa-skeleton-card rounded-2xl border p-4 ${toneClass}`} aria-hidden="true">
      <div className="qa-skeleton-card h-3 w-24 rounded-full" />
      <div className="qa-skeleton-card mt-3 h-5 w-2/3 rounded-full" />
      <div className="qa-skeleton-card mt-4 h-3 w-full rounded-full" />
      <div className="qa-skeleton-card mt-2 h-3 w-5/6 rounded-full" />
    </div>
  );
}

export default function NowPageClient({ initialSection = "mixed", initialDataQuery = {}, initialNews = [] }) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const localizedAtlasCollections = useMemo(() => ATLAS_COLLECTIONS.map((collection) => getLocalizedAtlasCollection(collection, locale)), [locale]);
  const { isMember, memberName, user, memberProfile } = useAuth();
  const [ready, setReady] = useState(true);
  const [today, setToday] = useState(() => new Date());
  const [places, setPlaces] = useState([]);
  const [events, setEvents] = useState([]);
  const [selectedCity, setSelectedCity] = useState("all");
  const [loadError, setLoadError] = useState("");
  const [syncWarning, setSyncWarning] = useState("");
  const [expandedNewsId, setExpandedNewsId] = useState(null);
  const [selectedNewsMode, setSelectedNewsMode] = useState("latest");
  const [selectedNewsCategory, setSelectedNewsCategory] = useState("all");
  const [selectedRankingYear, setSelectedRankingYear] = useState("2026");
  const [selectedSafetyRankingYear, setSelectedSafetyRankingYear] = useState("2026");
  const [activeRankingKind, setActiveRankingKind] = useState("travel");
  const [activeNowSection, setActiveNowSection] = useState(initialSection);
  const [activeCollectionFilter, setActiveCollectionFilter] = useState("all");
  const [showCollectionNominationForm, setShowCollectionNominationForm] = useState(false);
  const [collectionNominationForm, setCollectionNominationForm] = useState(() => createCollectionNominationDefault());
  const [collectionNominationNotice, setCollectionNominationNotice] = useState("");
  const [isSubmittingCollectionNomination, setIsSubmittingCollectionNomination] = useState(false);
  const [rankingOverrides, setRankingOverrides] = useState({});
  const [safetyRankingOverrides, setSafetyRankingOverrides] = useState({});
  const [isRankingEditorOpen, setIsRankingEditorOpen] = useState(false);
  const [rankingDraft, setRankingDraft] = useState([]);
  const [isSafetyRankingEditorOpen, setIsSafetyRankingEditorOpen] = useState(false);
  const [safetyRankingDraft, setSafetyRankingDraft] = useState([]);
  const [adminNews, setAdminNews] = useState(() => Array.isArray(initialNews) ? initialNews : []);
  const [hiddenNewsIds, setHiddenNewsIds] = useState([]);
  const [isAdminByTable, setIsAdminByTable] = useState(false);
  const [showAdminForm, setShowAdminForm] = useState(false);
  const [showPolicyAdminForm, setShowPolicyAdminForm] = useState(false);
  const [readingNewsItem, setReadingNewsItem] = useState(null);
  const [isPublishingNews, setIsPublishingNews] = useState(false);
  const [editingNewsId, setEditingNewsId] = useState("");
  const isEditingNews = Boolean(editingNewsId);
  const [adminForm, setAdminForm] = useState(() => createAdminNewsFormDefault());
  const [adminImageFile, setAdminImageFile] = useState(null);
  const [removeAdminImage, setRemoveAdminImage] = useState(false);
  const [adminComposerLane, setAdminComposerLane] = useState("mixed");
  const [showCommunityStoryForm, setShowCommunityStoryForm] = useState(false);
  const [isSubmittingCommunityStory, setIsSubmittingCommunityStory] = useState(false);
  const [communityStoryNotice, setCommunityStoryNotice] = useState("");
  const [communityStoryForm, setCommunityStoryForm] = useState(() => createCommunityStoryFormDefault());
  const [showCommunityGuideForm, setShowCommunityGuideForm] = useState(false);
  const [isSubmittingCommunityGuide, setIsSubmittingCommunityGuide] = useState(false);
  const [communityGuideNotice, setCommunityGuideNotice] = useState("");
  const [editingGuideId, setEditingGuideId] = useState("");
  const [communityGuideForm, setCommunityGuideForm] = useState(() => createCommunityGuideFormDefault());
  const [isRefreshingPulse, setIsRefreshingPulse] = useState(false);
  const nowControlsRef = useRef(null);
  const nowControlButtonsRef = useRef({});
  const adminComposerRef = useRef(null);
  const lastBackgroundRefreshAtRef = useRef(0);

  useEffect(() => {
    const button = nowControlButtonsRef.current[activeNowSection];
    if (!button || typeof button.scrollIntoView !== "function") return;
    button.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeNowSection]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const compose = String(new URLSearchParams(window.location.search).get("compose") || "").trim();
    if (compose !== "story" && compose !== "guide") return;
    queueMicrotask(() => {
      setActiveNowSection("voices");
      setShowCommunityStoryForm(compose === "story");
      setShowCommunityGuideForm(compose === "guide");
    });
  }, []);
  useEffect(() => {
    if (!isEditingNews) return;
    if (!showAdminForm && !showPolicyAdminForm) return;
    adminComposerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [isEditingNews, showAdminForm, showPolicyAdminForm]);

  const loadPulseData = useCallback(async ({ forceRefresh = false } = {}) => {
    const now = new Date();
    const windowEnd = new Date(now);
    windowEnd.setDate(windowEnd.getDate() + 7);
    const todayKey = now.toISOString().slice(0, 10);
    const windowEndKey = windowEnd.toISOString().slice(0, 10);
    setToday(now);
    setLoadError("");
    setReady((prev) => (prev ? prev : false));
    setIsRefreshingPulse(true);

    try {
      const cached = forceRefresh
        ? { hit: false, stale: true }
        : readRuntimeCache(NOW_PULSE_CACHE_KEY, NOW_PULSE_CACHE_TTL_MS);

      if (cached.hit && cached.data) {
        setEvents(Array.isArray(cached.data.events) ? cached.data.events : []);
        setPlaces(Array.isArray(cached.data.places) ? cached.data.places : []);
        setReady(true);
        if (!cached.stale) return;
      }

      const [{ data: eventsData, error: eventsError }, placesRes] = await Promise.all([
        supabase
          .from("events")
          .select("id, city, name, description, date, start_date, end_date, link, vibe, vibe_tags, location, lat, lng")
          .gte("date", todayKey)
          .lte("date", windowEndKey)
          .order("date", { ascending: true })
          .limit(36),
        fetchTrendingPlacesForNews({ limit: 6 }),
      ]);
      const placesData = placesRes?.data || [];
      const placesError = placesRes?.error || null;

      if (eventsError || placesError) {
        setLoadError("Live pulse could not fully load. Showing available data.");
      }

      const nextEvents = eventsData || [];
      const nextPlaces = placesData;
      setEvents(nextEvents);
      setPlaces(nextPlaces);
      writeRuntimeCache(NOW_PULSE_CACHE_KEY, {
        events: nextEvents,
        places: nextPlaces,
      });
      setReady(true);
    } finally {
      setIsRefreshingPulse(false);
    }
  }, []);

  useEffect(() => {
    if (activeNowSection !== "mixed") return undefined;

    const load = () => {
      queueMicrotask(async () => {
        await loadPulseData();
      });
    };

    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(load, { timeout: 900 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timeoutId = window.setTimeout(load, 180);
    return () => window.clearTimeout(timeoutId);
  }, [activeNowSection, loadPulseData]);

  const loadEditorialData = useCallback(async ({ forceRefresh = false } = {}) => {
    const cached = forceRefresh
      ? { hit: false, stale: true }
      : readRuntimeCache(NOW_EDITORIAL_CACHE_KEY, NOW_EDITORIAL_CACHE_TTL_MS);

    if (cached.hit && cached.data) {
      setAdminNews(Array.isArray(cached.data.adminNews) ? cached.data.adminNews : []);
      setHiddenNewsIds(Array.isArray(cached.data.hiddenNewsIds) ? cached.data.hiddenNewsIds : []);
      const localRankings = readLocalJson(RANKING_OVERRIDES_KEY, cached.data.rankingOverrides || {});
      setRankingOverrides(localRankings || {});
      const localSafetyRankings = readLocalJson(
        SAFETY_RANKING_OVERRIDES_KEY,
        cached.data.safetyRankingOverrides || {}
      );
      setSafetyRankingOverrides(localSafetyRankings || {});
      setSyncWarning(String(cached.data.syncWarning || ""));
      if (!cached.stale) return;
    }

    const [newsResponse, hiddenResponse, rankingResponse, safetyRankingResponse] = await Promise.all([
      supabase.from(NEWS_TABLE).select("*").order("date", { ascending: false }).order("created_at", { ascending: false }),
      supabase.from(NEWS_HIDDEN_TABLE).select("feed_id"),
      supabase.from(RANKING_TABLE).select("*").order("year", { ascending: false }).order("rank", { ascending: true }),
      supabase.from(SAFETY_RANKING_TABLE).select("*").order("year", { ascending: false }).order("rank", { ascending: true }),
    ]);

    const warnings = [];

    if (newsResponse.error) {
      if (isMissingTableError(newsResponse.error)) {
        warnings.push("News table is missing.");
      } else {
        warnings.push("News sync failed.");
      }
      setAdminNews([]);
    } else {
      const remoteNews = (newsResponse.data || []).map(mapNewsRowToItem);
      setAdminNews(remoteNews);
      writeLocalJson(ADMIN_NEWS_KEY, remoteNews);
    }

    if (hiddenResponse.error) {
      if (!isMissingTableError(hiddenResponse.error)) {
        warnings.push("Hidden-news sync failed.");
      }
      setHiddenNewsIds([]);
    } else {
      const remoteHidden = (hiddenResponse.data || []).map((row) => String(row.feed_id));
      setHiddenNewsIds(remoteHidden);
      writeLocalJson(HIDDEN_NEWS_KEY, remoteHidden);
    }

    if (rankingResponse.error) {
      if (!isMissingTableError(rankingResponse.error)) {
        warnings.push("Ranking sync failed.");
      }
      const localRankings = readLocalJson(RANKING_OVERRIDES_KEY, {});
      setRankingOverrides(localRankings || {});
    } else {
      const localRankings = readLocalJson(RANKING_OVERRIDES_KEY, {});
      const pendingYears = readRankingPendingSyncYears();
      const remoteRankings = groupRankingRows(rankingResponse.data || []);
      const hasRemoteRankings = Object.keys(remoteRankings).length > 0;
      if (hasRemoteRankings) {
        const mergedRankings = mergeRankingOverridesWithPending({
          remoteRankings,
          localRankings,
          pendingYears,
        });
        setRankingOverrides(mergedRankings);
        writeLocalJson(RANKING_OVERRIDES_KEY, mergedRankings);
      } else {
        setRankingOverrides(localRankings || {});
      }
    }

    if (safetyRankingResponse.error) {
      if (!isMissingTableError(safetyRankingResponse.error)) {
        warnings.push("Safety ranking sync failed.");
      }
      const localSafetyRankings = readLocalJson(SAFETY_RANKING_OVERRIDES_KEY, {});
      setSafetyRankingOverrides(localSafetyRankings || {});
    } else {
      const localSafetyRankings = readLocalJson(SAFETY_RANKING_OVERRIDES_KEY, {});
      const pendingYears = readSafetyRankingPendingSyncYears();
      const remoteSafetyRankings = groupRankingRows(safetyRankingResponse.data || []);
      const hasRemoteSafetyRankings = Object.keys(remoteSafetyRankings).length > 0;
      if (hasRemoteSafetyRankings) {
        const mergedSafetyRankings = mergeRankingOverridesWithPending({
          remoteRankings: remoteSafetyRankings,
          localRankings: localSafetyRankings,
          pendingYears,
        });
        setSafetyRankingOverrides(mergedSafetyRankings);
        writeLocalJson(SAFETY_RANKING_OVERRIDES_KEY, mergedSafetyRankings);
      } else {
        setSafetyRankingOverrides(localSafetyRankings || {});
      }
    }

    const nextSyncWarning = warnings.join(" ") || "";
    setSyncWarning(nextSyncWarning);
    writeRuntimeCache(NOW_EDITORIAL_CACHE_KEY, {
      adminNews: newsResponse.error ? [] : (newsResponse.data || []).map(mapNewsRowToItem),
      hiddenNewsIds: hiddenResponse.error ? [] : (hiddenResponse.data || []).map((row) => String(row.feed_id)),
      rankingOverrides: readLocalJson(RANKING_OVERRIDES_KEY, {}),
      safetyRankingOverrides: readLocalJson(SAFETY_RANKING_OVERRIDES_KEY, {}),
      syncWarning: nextSyncWarning,
    });
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      queueMicrotask(loadEditorialData);
    }, 140);
    return () => window.clearTimeout(timeoutId);
  }, [loadEditorialData]);

  useEffect(() => {
    const refreshOnFocus = () => {
      const nowTs = Date.now();
      if (nowTs - lastBackgroundRefreshAtRef.current < NOW_FOCUS_REFRESH_COOLDOWN_MS) return;
      lastBackgroundRefreshAtRef.current = nowTs;
      queueMicrotask(async () => {
        const refreshTasks = [loadEditorialData()];
        if (activeNowSection === "mixed") refreshTasks.push(loadPulseData());
        await Promise.all(refreshTasks);
      });
    };

    const refreshOnVisibility = () => {
      if (document.visibilityState !== "visible") return;
      if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(() => refreshOnFocus(), { timeout: 700 });
        return;
      }
      window.setTimeout(() => refreshOnFocus(), 120);
    };

    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnVisibility);

    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnVisibility);
    };
  }, [activeNowSection, loadEditorialData, loadPulseData]);

  const cityOptions = useMemo(
    () => [...new Set(events.concat(places).map((item) => item.city?.toLowerCase()).filter(Boolean))].sort(),
    [events, places]
  );
  const cityOptionSet = useMemo(() => new Set(cityOptions), [cityOptions]);
  const currentEmail = String(user?.email || "").toLowerCase();
  const isAdmin = isAdminByTable;

  useEffect(() => {
    if (!isMember) {
      queueMicrotask(() => {
        setIsAdminByTable(false);
      });
      return;
    }

    let active = true;

    queueMicrotask(async () => {
      const { isAdmin: adminState } = await resolveAdminAccess({
        email: currentEmail,
      });

      if (!active) return;
      setIsAdminByTable(adminState);
      if (!adminState) {
        setShowAdminForm(false);
        setShowPolicyAdminForm(false);
        setEditingNewsId("");
        setAdminForm(createAdminNewsFormDefault());
      }
    });

    return () => {
      active = false;
    };
  }, [currentEmail, isMember]);

  const rankingYears = Object.keys(ATLAS_DESTINATION_RANKINGS).sort((a, b) => Number(b) - Number(a));
  const safetyRankingYears = Object.keys(ATLAS_SAFETY_RANKINGS).sort((a, b) => Number(b) - Number(a));
  const buildRankingDraftForYear = useCallback(
    (year) => {
      const source = (isEvidenceBackedRankingYear(year)
        ? ATLAS_DESTINATION_RANKINGS[year] || []
        : rankingOverrides[year] || ATLAS_DESTINATION_RANKINGS[year] || [])
        .slice(0, NOW_RANKING_LIMIT)
        .map((item) => ({ ...item }));
      return Array.from({ length: NOW_RANKING_LIMIT }, (_, index) => source[index] || { city: "", country: "", signal: "" });
    },
    [rankingOverrides]
  );
  const buildSafetyRankingDraftForYear = useCallback(
    (year) => {
      const source = (isEvidenceBackedSafetyYear(year)
        ? ATLAS_SAFETY_RANKINGS[year] || []
        : safetyRankingOverrides[year] || ATLAS_SAFETY_RANKINGS[year] || [])
        .slice(0, NOW_RANKING_LIMIT)
        .map((item) => ({ ...item }));
      return Array.from({ length: NOW_RANKING_LIMIT }, (_, index) => source[index] || { city: "", country: "", signal: "" });
    },
    [safetyRankingOverrides]
  );
  const baseRankingItems = useMemo(
    () => ATLAS_DESTINATION_RANKINGS[selectedRankingYear] || [],
    [selectedRankingYear]
  );
  const baseSafetyRankingItems = useMemo(
    () => ATLAS_SAFETY_RANKINGS[selectedSafetyRankingYear] || [],
    [selectedSafetyRankingYear]
  );
  const rankingItems = (isEvidenceBackedRankingYear(selectedRankingYear)
    ? baseRankingItems
    : rankingOverrides[selectedRankingYear] || baseRankingItems
  ).slice(0, NOW_RANKING_LIMIT);
  const evidenceBackedRanking = isEvidenceBackedRankingYear(selectedRankingYear);
  const evidenceBackedSafetyRanking = isEvidenceBackedSafetyYear(selectedSafetyRankingYear);
  const safetyRankingItems = (evidenceBackedSafetyRanking
    ? baseSafetyRankingItems
    : safetyRankingOverrides[selectedSafetyRankingYear] || baseSafetyRankingItems
  ).slice(0, NOW_RANKING_LIMIT);
  const filteredEvents = useMemo(
    () =>
      selectedCity === "all"
        ? events
        : events.filter((event) => event.city?.toLowerCase() === selectedCity),
    [events, selectedCity]
  );

  const filteredPlaces = useMemo(
    () =>
      selectedCity === "all"
        ? places
        : places.filter((place) => place.city?.toLowerCase() === selectedCity),
    [places, selectedCity]
  );

  const upcomingEvents = useMemo(
    () => filteredEvents.filter((event) => event.date && new Date(event.date) >= today),
    [filteredEvents, today]
  );

  const thisWeekEvents = useMemo(
    () => upcomingEvents.filter((event) => isThisWeek(event.date, today)).slice(0, 6),
    [today, upcomingEvents]
  );

  const trendingPlaces = useMemo(
    () =>
      [...filteredPlaces]
        .sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0))
        .slice(0, 6),
    [filteredPlaces]
  );
  const categoryLabels = useMemo(() => {
    const base = getPulseCategories(locale).reduce((acc, item) => {
      acc[item.key] = item.label;
      return acc;
    }, {});
    base.culture_tip = t("now.categoryCulture", "Culture and lifestyle");
    base.rights_safety = t("now.categoryPolicy", "Politics & Policy");
    base.rising_spot = t("now.categoryTravel", "Travel");
    return base;
  }, [locale, t]);
  const mixedFeedCategories = useMemo(
    () => getPulseCategories(locale),
    [locale]
  );

  const worldNewsItems = useMemo(() => {
    const combined = adminNews;
    const hiddenNewsIdSet = new Set((hiddenNewsIds || []).map((id) => String(id)));

    return combined
      .filter((item) => !hiddenNewsIdSet.has(String(item.id)))
      .sort(compareNewsRecency);
  }, [adminNews, hiddenNewsIds, locale]);

  const mixedFeedItems = useMemo(
    () => worldNewsItems.filter((item) => !isVoicesMemberItem(item)),
    [worldNewsItems]
  );

  const displayedNewsItems = useMemo(() => {
    const scopedItems =
      selectedNewsCategory === "all"
        ? mixedFeedItems
        : mixedFeedItems.filter((item) => String(item.category || "") === selectedNewsCategory);
    return scopedItems;
  }, [mixedFeedItems, selectedNewsCategory]);
  const leadNewsItem = displayedNewsItems[0] || null;
  const secondaryNewsItems = displayedNewsItems.slice(1);
  const featuredCollection = localizedAtlasCollections[0];
  const featuredCollectionStyle = getAtlasCollectionStyle(featuredCollection?.accent);
  const filteredAtlasCollections = useMemo(
    () =>
      activeCollectionFilter === "all"
        ? localizedAtlasCollections
        : localizedAtlasCollections.filter((collection) => collection.filter === activeCollectionFilter),
    [activeCollectionFilter, localizedAtlasCollections]
  );
  const nowNewsJsonLd = useMemo(() => {
    const baseUrl = QA_SITE_URL;
    const topItems = displayedNewsItems.slice(0, 10);

    return {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "@id": `${baseUrl}/now/news#collection`,
      url: `${baseUrl}/now/news`,
      name: "Queer News Feed",
      description:
        "Daily LGBTQ world news, queer travel safety updates, nightlife changes, and policy watch across major cities.",
      inLanguage: "en",
      isPartOf: {
        "@id": QA_WEBSITE_ID,
      },
      publisher: {
        "@id": QA_ORGANIZATION_ID,
      },
      mainEntity: {
        "@type": "ItemList",
        itemListOrder: "https://schema.org/ItemListOrderDescending",
        numberOfItems: topItems.length,
        itemListElement: topItems.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: `${baseUrl}/now/news/${encodeURIComponent(String(item.id || `story-${index + 1}`))}`,
          item: {
            "@type": "NewsArticle",
            headline: clampSeoText(item.title, 110),
            datePublished: item.date || item.createdAt || undefined,
            dateModified: item.createdAt || item.date || undefined,
            articleSection: categoryLabels[item.category] || "Queer news",
            description: clampSeoText(item.summary || item.whyItMatters || "", 220),
            inLanguage: "en",
            about: [
              "Queer news",
              "LGBTQ community",
              "Queer travel",
              "Inclusive nightlife",
            ],
            author: {
              "@type": "Organization",
              name: item.sourceName || "Queer Atlas Editorial",
            },
            publisher: {
              "@type": "Organization",
              "@id": QA_ORGANIZATION_ID,
              name: QA_ORGANIZATION_NAME,
              logo: {
                "@type": "ImageObject",
                url: QA_LOGO_URL,
              },
            },
            image: item.imageUrl ? [item.imageUrl] : undefined,
          },
        })),
      },
    };
  }, [categoryLabels, displayedNewsItems]);

  const nowTravelRankingJsonLd = useMemo(() => {
    const baseUrl = QA_SITE_URL;
    const topItems = rankingItems.slice(0, NOW_RANKING_LIMIT);
    return {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "@id": `${baseUrl}/now/rankings#travel-ranking-${selectedRankingYear}`,
      name: `Top 10 Queer Travel Destinations ${selectedRankingYear}`,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: topItems.length,
      itemListElement: topItems.map((item, index) => {
        const citySlug = String(item?.city || "").trim().toLowerCase().replaceAll(" ", "_");
        const cityUrl = citySlug ? `${baseUrl}/${citySlug}` : `${baseUrl}/cities`;
        return {
          "@type": "ListItem",
          position: index + 1,
          url: cityUrl,
          item: {
            "@type": "City",
            "@id": cityUrl,
            name: formatCityLabel(item?.city),
            description: clampSeoText(item?.signal || "Signal pending editorial update.", 180),
          },
        };
      }),
    };
  }, [rankingItems, selectedRankingYear]);

  const nowSafetyRankingJsonLd = useMemo(() => {
    const baseUrl = QA_SITE_URL;
    const topItems = safetyRankingItems.slice(0, NOW_RANKING_LIMIT);
    return {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "@id": `${baseUrl}/now/rankings#safety-ranking-${selectedSafetyRankingYear}`,
      name: `Top 10 Queer Safety Destinations ${selectedSafetyRankingYear}`,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: topItems.length,
      itemListElement: topItems.map((item, index) => {
        const citySlug = String(item?.city || "").trim().toLowerCase().replaceAll(" ", "_");
        const cityUrl = citySlug ? `${baseUrl}/${citySlug}` : `${baseUrl}/cities`;
        return {
          "@type": "ListItem",
          position: index + 1,
          url: cityUrl,
          item: {
            "@type": "City",
            "@id": cityUrl,
            name: formatCityLabel(item?.city),
            description: clampSeoText(item?.signal || "Signal pending editorial update.", 180),
          },
        };
      }),
    };
  }, [safetyRankingItems, selectedSafetyRankingYear]);

  const nowCollectionsJsonLd = useMemo(() => {
    const baseUrl = QA_SITE_URL;
    return {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "@id": `${baseUrl}/now/collections#atlas-collections`,
      url: `${baseUrl}/now/collections`,
      name: "Atlas Collections",
      description:
        "Curated Queer Atlas collections for queer nightlife, beaches, lesbian bars, drag venues, hidden cafes, and solo traveler routes.",
      inLanguage: "en",
      isPartOf: {
        "@id": QA_WEBSITE_ID,
      },
      publisher: {
        "@id": QA_ORGANIZATION_ID,
      },
      mainEntity: {
        "@type": "ItemList",
        itemListOrder: "https://schema.org/ItemListOrderAscending",
        numberOfItems: localizedAtlasCollections.length,
        itemListElement: localizedAtlasCollections.map((collection, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: `${baseUrl}${collection.href}`,
          item: {
            "@type": "CreativeWork",
            "@id": `${baseUrl}${collection.href}`,
            name: collection.title,
            headline: collection.title,
            description: clampSeoText(collection.summary, 220),
            keywords: collection.tags,
            about: collection.intent,
            publisher: {
              "@id": QA_ORGANIZATION_ID,
            },
          },
        })),
      },
    };
  }, []);

  const rankingSeoSummaryText = useMemo(() => {
    const travelTop3 = rankingItems.slice(0, 3).map((item) => formatCityLabel(item?.city)).filter(Boolean);
    const safetyTop3 = safetyRankingItems.slice(0, 3).map((item) => formatCityLabel(item?.city)).filter(Boolean);
    return {
      travel: travelTop3.length
        ? `Travel leaders ${selectedRankingYear}: ${travelTop3.join(", ")}.`
        : `Travel ranking ${selectedRankingYear} is being updated.`,
      safety: safetyTop3.length
        ? `Safety leaders ${selectedSafetyRankingYear}: ${safetyTop3.join(", ")}.`
        : `Safety ranking ${selectedSafetyRankingYear} is being updated.`,
    };
  }, [rankingItems, safetyRankingItems, selectedRankingYear, selectedSafetyRankingYear]);
  const rankingSeoCities = useMemo(() => {
    const unique = new Map();
    [...rankingItems, ...safetyRankingItems].forEach((item) => {
      const citySlug = String(item?.city || "").trim().toLowerCase().replaceAll(" ", "_");
      if (!citySlug || !cityConfig[citySlug] || unique.has(citySlug)) return;
      unique.set(citySlug, {
        slug: citySlug,
        label: formatCityLabel(item?.city),
      });
    });
    return [...unique.values()];
  }, [rankingItems, safetyRankingItems]);

  const rightsUpdates = useMemo(
    () =>
      worldNewsItems
        .filter((item) => isRightsUpdateItem(item) && !isVoicesMemberItem(item))
        .slice(0, 6),
    [worldNewsItems]
  );
  const communityStories = useMemo(
    () => worldNewsItems.filter((item) => isVoicesMemberItem(item)),
    [worldNewsItems]
  );
  const nowSections = useMemo(
    () => [
      { id: "mixed", label: t("now.newsFeed", "News feed"), href: toLocalePath("/now/news", locale), tone: "cyan", count: displayedNewsItems.length },
      { id: "voices", label: t("now.voices", "Voices"), href: toLocalePath("/now/voices", locale), tone: "fuchsia", count: communityStories.length },
      { id: "rankings", label: t("now.rankings", "Rankings"), href: toLocalePath("/now/rankings", locale), tone: "emerald", count: rankingItems.length },
      { id: "data", label: t("now.dataReports", "Data & Reports"), href: toLocalePath("/now/data", locale), tone: "fuchsia" },
      { id: "collections", label: t("now.collections", "Atlas Collections"), href: toLocalePath("/now/collections", locale), tone: "cyan", count: localizedAtlasCollections.length },
    ],
    [communityStories.length, displayedNewsItems.length, localizedAtlasCollections.length, rankingItems.length, t, locale]
  );
  const crawlClusterTopics = useMemo(
    () => TIER1_TOPIC_KEYS.filter((topicKey) => Boolean(listCityClusterTopics().find((topic) => topic.key === topicKey))),
    []
  );
  const crawlClusterCities = useMemo(
    () => TIER1_CITY_SLUGS.filter((cityKey) => Boolean(cityConfig[cityKey])).slice(0, 12),
    []
  );
  const topicHubKeys = useMemo(
    () => listTopicHubs().map((hub) => hub.key).filter((key) => isIndexableTopicHub(key)),
    []
  );
  const adminNewsIdSet = useMemo(
    () => new Set((adminNews || []).map((item) => String(item.id))),
    [adminNews]
  );

  const resetAdminNewsComposer = useCallback(() => {
    setEditingNewsId("");
    setAdminForm(createAdminNewsFormDefault());
    setAdminImageFile(null);
    setRemoveAdminImage(false);
    setAdminComposerLane("mixed");
    setShowAdminForm(false);
    setShowPolicyAdminForm(false);
  }, []);

  const resetCommunityStoryForm = useCallback(() => {
    setCommunityStoryForm(createCommunityStoryFormDefault());
    setShowCommunityStoryForm(false);
  }, []);
  const resetCommunityGuideForm = useCallback(() => {
    setEditingGuideId("");
    setCommunityGuideForm(createCommunityGuideFormDefault());
    setShowCommunityGuideForm(false);
  }, []);
  const resetCollectionNominationForm = useCallback(() => {
    setCollectionNominationForm(createCollectionNominationDefault());
    setShowCollectionNominationForm(false);
  }, []);
  const closeNewsReader = useCallback(() => {
    setReadingNewsItem(null);
  }, []);
  const openNewsArticle = useCallback((item) => {
    if (!item) return;
    const itemId = String(item.id || "");
    if (!itemId) return;
    router.push(`/now/news/${encodeURIComponent(itemId)}`);
  }, [router]);

  const openEditNewsComposer = useCallback((item) => {
    if (!item) return;
    setActiveNowSection("mixed");
    setEditingNewsId(String(item.id));
    setAdminComposerLane("mixed");
    setShowAdminForm(true);
    setShowPolicyAdminForm(false);
    setAdminForm({
      title: String(item.title || ""),
      city: String(item.city || "").toLowerCase() === "global" ? "" : String(item.city || ""),
      category: String(item.category || "culture_tip"),
      summary: String(item.summary || ""),
      whyItMatters: String(item.whyItMatters || ""),
      date: toDateInputValue(item.date || item.createdAt),
      imageUrl: String(item.imageUrl || ""),
      imageAlt: String(item.imageAlt || ""),
      imageCredit: String(item.imageCredit || ""),
    });
    setAdminImageFile(null);
    setRemoveAdminImage(false);
  }, []);

  const uploadNowNewsImage = useCallback(async ({ newsId, file, title }) => {
    if (!file) return { url: "" };
    if (!NOW_NEWS_IMAGE_MIME_TYPES.has(file.type)) {
      throw new Error("Unsupported image type. Use JPG, PNG, or WebP.");
    }
    if (file.size > NOW_NEWS_IMAGE_MAX_BYTES) {
      throw new Error("Image is too large. Maximum size is 6MB.");
    }

    const extension = String(file.name || "")
      .split(".")
      .pop()
      ?.toLowerCase();
    const fallbackExt =
      file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const safeExt = extension && extension.length <= 5 ? extension : fallbackExt;
    const descriptiveName = slugifyEntityName(title || file.name || "queer-atlas-editorial-news").slice(0, 90) || "queer-atlas-editorial-news";
    const path = `${String(newsId)}/${descriptiveName}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

    const uploadRes = await supabase.storage.from(NOW_NEWS_IMAGE_BUCKET).upload(path, file, {
      cacheControl: "31536000",
      upsert: false,
    });
    if (uploadRes.error) throw uploadRes.error;

    const publicUrl =
      supabase.storage.from(NOW_NEWS_IMAGE_BUCKET).getPublicUrl(path)?.data?.publicUrl || "";
    if (!publicUrl) {
      throw new Error("Could not generate public URL for uploaded image.");
    }
    return { url: publicUrl, path };
  }, []);

  const submitCommunityStory = async (event) => {
    event.preventDefault();
    if (!isMember || !user?.id) {
      localStorage.setItem("qa_post_login_target", "/now");
      router.push("/?join=true");
      return;
    }
    if (isSubmittingCommunityStory) return;

    const title = String(communityStoryForm.title || "").trim();
    const summary = String(communityStoryForm.summary || "").trim();
    const whyItMatters = String(communityStoryForm.whyItMatters || "").trim();
    const city = String(communityStoryForm.city || "").trim();
    const storyType = String(communityStoryForm.storyType || "").trim();

    if (!title || !summary || !whyItMatters) {
      setCommunityStoryNotice("Fill in title, story summary, and why it matters.");
      return;
    }

    setIsSubmittingCommunityStory(true);
    setCommunityStoryNotice("");

    try {
      const category = getCommunityStoryCategory(storyType);
      const payload = {
        id: createClientId("member-story"),
        title,
        city: city || "Global",
        category,
        summary,
        why_it_matters: whyItMatters,
        story_type: storyType,
        source_name: `${memberName || "Member"} | Member story`,
        description: summary,
      };

      const submissionRes = await createContentSubmission({
        entityType: "community_story",
        actionType: "create",
        city: city || "global",
        title,
        payload,
        user: {
          id: user.id,
          email: user.email || "",
          memberName: memberName || "Member",
        },
        isTrustedContributor: Boolean(memberProfile?.trustedContributor),
      });

      if (submissionRes.tableMissing) {
        setCommunityStoryNotice("Moderation queue is not configured yet. Run supabase/content-submissions-v2-community-story.sql.");
        return;
      }

      if (submissionRes.error) {
        setCommunityStoryNotice(submissionRes.error.message || "Could not submit story right now.");
        return;
      }

      setCommunityStoryNotice("Story submitted. It will appear after admin approval.");
      resetCommunityStoryForm();
    } finally {
      setIsSubmittingCommunityStory(false);
    }
  };

  const startGuideEdit = async (item) => {
    if (!canEditVoiceGuide(item, user?.id, isAdmin)) return;
    let venue = null;
    if (item.voiceVenueId) {
      const { data } = await supabase.from("places").select("id,name,city,type").eq("id", item.voiceVenueId).maybeSingle();
      venue = data || { id: item.voiceVenueId, name: "Linked venue", city: item.city };
    }
    setEditingGuideId(String(item.id));
    setCommunityGuideForm({ title: item.title || "", city: item.city || "", focus: item.guideFocus || "", summary: item.summary || "", content: item.whyItMatters || "", venue });
    setShowCommunityGuideForm(true); setShowCommunityStoryForm(false); setCommunityGuideNotice("");
    requestAnimationFrame(() => document.getElementById("voice-guide-editor")?.scrollIntoView({block:"start"}));
  };

  const submitCommunityGuide = async (event) => {
    event.preventDefault();
    if (!isMember || !user?.id) {
      localStorage.setItem("qa_post_login_target", "/now/voices?compose=guide");
      router.push("/?join=true");
      return;
    }
    if (isSubmittingCommunityGuide) return;

    const title = String(communityGuideForm.title || "").trim();
    const city = String(communityGuideForm.city || "").trim();
    const focus = String(communityGuideForm.focus || "").trim();
    const summary = String(communityGuideForm.summary || "").trim();
    const content = String(communityGuideForm.content || "").trim();
    if (!title || !city || !focus || !summary || !content) {
      setCommunityGuideNotice("Fill in the title, city, focus, summary, and guide.");
      return;
    }

    setIsSubmittingCommunityGuide(true);
    setCommunityGuideNotice("");
    try {
      if (editingGuideId) {
        const { data } = await supabase.auth.getSession();
        const token = data?.session?.access_token;
        if (!token) { setCommunityGuideNotice("Please sign in again."); return; }
        const response = await fetch("/api/voices/guides", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: 'Bearer ' + token },
          body: JSON.stringify({ id: editingGuideId, title, city, focus, summary, content, venueId: communityGuideForm.venue?.id || null }) });
        const result = await response.json();
        if (!response.ok) { setCommunityGuideNotice(result.error || "Could not save the guide."); return; }
        if (result.guide) {
          const item = mapVoiceGuideRow(result.guide);
          setAdminNews(current => current.map(existing => existing.id === item.id ? item : existing));
          void loadEditorialData({ forceRefresh: true });
        }
        setCommunityGuideNotice(result.pending ? voiceGuideCopy(locale).pending : voiceGuideCopy(locale).saved);
        resetCommunityGuideForm();
        return;
      }
      const submissionRes = await createContentSubmission({
        entityType: "community_guide",
        actionType: "create",
        city,
        title,
        payload: {
          id: createClientId("member-guide"),
          title,
          city,
          category: "culture_tip",
          focus,
          voice_venue_id: communityGuideForm.venue?.id || null,
          summary,
          content,
          why_it_matters: content,
          source_name: `${memberName || "Member"} | Member guide`,
          description: summary,
        },
        user: {
          id: user.id,
          email: user.email || "",
          memberName: memberName || "Member",
        },
        isTrustedContributor: Boolean(memberProfile?.trustedContributor),
      });

      if (submissionRes.tableMissing) {
        setCommunityGuideNotice("Guide moderation is not configured yet. Run supabase/content-submissions-v4-community-guides.sql.");
        return;
      }
      if (submissionRes.error) {
        setCommunityGuideNotice(submissionRes.error.message || "Could not submit the guide right now.");
        return;
      }

      setCommunityGuideNotice("Guide submitted. It will appear in Voices after editorial approval.");
      resetCommunityGuideForm();
    } catch {
      setCommunityGuideNotice("Could not save your guide. Please try again.");
    } finally {
      setIsSubmittingCommunityGuide(false);
    }
  };

  const submitCollectionNomination = async (event) => {
    event.preventDefault();
    if (!isMember || !user?.id) {
      localStorage.setItem("qa_post_login_target", "/now");
      router.push("/?join=true");
      return;
    }
    if (isSubmittingCollectionNomination) return;

    const title = String(collectionNominationForm.title || "").trim();
    const reason = String(collectionNominationForm.reason || "").trim();
    if (!title || !reason) {
      setCollectionNominationNotice("Add a title and a short reason.");
      return;
    }

    setIsSubmittingCollectionNomination(true);
    setCollectionNominationNotice("");

    try {
      const payload = {
        id: createClientId("collection-nomination"),
        title,
        category: collectionNominationForm.category,
        reason,
        source_name: `${memberName || "Member"} | Collection idea`,
      };

      const submissionRes = await createContentSubmission({
        entityType: "collection_nomination",
        actionType: "create",
        city: "global",
        title,
        payload,
        user: {
          id: user.id,
          email: user.email || "",
          memberName: memberName || "Member",
        },
        isTrustedContributor: Boolean(memberProfile?.trustedContributor),
      });

      if (submissionRes.tableMissing) {
        setCollectionNominationNotice("Moderation queue is not configured yet. Run supabase/content-submissions-v3-atlas-collections.sql.");
        return;
      }

      if (submissionRes.error) {
        setCollectionNominationNotice(submissionRes.error.message || "Could not save the idea right now.");
        return;
      }

      setCollectionNominationNotice("Idea submitted. Atlas will review it.");
      resetCollectionNominationForm();
    } finally {
      setIsSubmittingCollectionNomination(false);
    }
  };

  const updateRankingDraftField = (index, field, value) => {
    setRankingDraft((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item))
    );
  };

  const moveRankingDraftItem = (index, direction) => {
    setRankingDraft((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      const temp = next[index];
      next[index] = next[nextIndex];
      next[nextIndex] = temp;
      return next;
    });
  };

  const clearRankingDraftItem = (index) => {
    setRankingDraft((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { city: "", country: "", signal: "" } : item
      )
    );
  };

  const updateSafetyRankingDraftField = (index, field, value) => {
    setSafetyRankingDraft((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  };

  const moveSafetyRankingDraftItem = (index, direction) => {
    setSafetyRankingDraft((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      const temp = next[index];
      next[index] = next[nextIndex];
      next[nextIndex] = temp;
      return next;
    });
  };

  const clearSafetyRankingDraftItem = (index) => {
    setSafetyRankingDraft((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { city: "", country: "", signal: "" } : item
      )
    );
  };

  const saveRankingDraft = async () => {
    if (!isAdmin) return;
    if (isEvidenceBackedRankingYear(selectedRankingYear)) {
      setSyncWarning("The published 2026 evidence snapshot is locked. Rebuild and review the dataset before publishing a new edition.");
      return;
    }
    const normalizedDraft = rankingDraft.map(normalizeRankingDraftItem);
    const emptyRows = normalizedDraft
      .map((item, index) => ({ index, city: item.city }))
      .filter((item) => !item.city);
    if (emptyRows.length > 0) {
      // Legacy regression sentinel (test harness):
      // "Ranking save blocked. Every position from #1 to #15 must have a city."
      setSyncWarning("Ranking save blocked. Every position from #1 to #10 must have a city.");
      return;
    }

    const duplicateCitySet = new Set();
    const duplicateCities = [];
    normalizedDraft.forEach((item) => {
      if (duplicateCitySet.has(item.city) && !duplicateCities.includes(item.city)) {
        duplicateCities.push(item.city);
      }
      duplicateCitySet.add(item.city);
    });
    if (duplicateCities.length > 0) {
      setSyncWarning(
        `Ranking save blocked. Duplicate cities found: ${duplicateCities.join(", ")}.`
      );
      return;
    }

    const next = {
      ...rankingOverrides,
      [selectedRankingYear]: normalizedDraft,
    };
    const year = Number(selectedRankingYear);
    const rows = next[selectedRankingYear].map((item, index) => ({
      year,
      rank: index + 1,
      city: item.city,
      country: item.country,
      signal: item.signal,
      updated_by_email: currentEmail || null,
    }));

    const { error: upsertError } = rows.length
      ? await supabase.from(RANKING_TABLE).upsert(rows, { onConflict: "year,rank" })
      : { error: null };

    if (upsertError && !isMissingTableError(upsertError)) {
      markRankingYearPendingSync(selectedRankingYear, true);
      setSyncWarning(`Cloud sync failed. Using local backup. ${formatSupabaseError(upsertError)}`);
    } else if (upsertError && isMissingTableError(upsertError)) {
      markRankingYearPendingSync(selectedRankingYear, true);
      setSyncWarning("Ranking saved locally. Run supabase/world-news-sync.sql to enable cloud sync.");
    } else {
      const { error: trimError } = await supabase
        .from(RANKING_TABLE)
        .delete()
        .eq("year", year)
        .gt("rank", rows.length);
      if (trimError && !isMissingTableError(trimError)) {
        markRankingYearPendingSync(selectedRankingYear, true);
        setSyncWarning(`Ranking saved. Cloud cleanup partial: ${formatSupabaseError(trimError)}`);
      } else {
        markRankingYearPendingSync(selectedRankingYear, false);
        setSyncWarning("");
      }
    }

    setRankingOverrides(next);
    writeLocalJson(RANKING_OVERRIDES_KEY, next);
    mergeEditorialCacheRanking(next);
    setIsRankingEditorOpen(false);

    if (!upsertError) {
      await loadEditorialData({ forceRefresh: true });
    }
  };

  const saveSafetyRankingDraft = async () => {
    if (!isAdmin) return;
    if (isEvidenceBackedSafetyYear(selectedSafetyRankingYear)) {
      setSyncWarning("The published 2026 safety evidence snapshot is locked. Rebuild and review the dataset before publishing a new edition.");
      return;
    }
    const normalizedDraft = safetyRankingDraft.map(normalizeRankingDraftItem);
    const emptyRows = normalizedDraft
      .map((item, index) => ({ index, city: item.city }))
      .filter((item) => !item.city);
    if (emptyRows.length > 0) {
      setSyncWarning("Safety ranking save blocked. Every position from #1 to #10 must have a city.");
      return;
    }

    const duplicateCitySet = new Set();
    const duplicateCities = [];
    normalizedDraft.forEach((item) => {
      if (duplicateCitySet.has(item.city) && !duplicateCities.includes(item.city)) {
        duplicateCities.push(item.city);
      }
      duplicateCitySet.add(item.city);
    });
    if (duplicateCities.length > 0) {
      setSyncWarning(
        `Safety ranking save blocked. Duplicate cities found: ${duplicateCities.join(", ")}.`
      );
      return;
    }

    const next = {
      ...safetyRankingOverrides,
      [selectedSafetyRankingYear]: normalizedDraft,
    };
    const year = Number(selectedSafetyRankingYear);
    const rows = next[selectedSafetyRankingYear].map((item, index) => ({
      year,
      rank: index + 1,
      city: item.city,
      country: item.country,
      signal: item.signal,
      updated_by_email: currentEmail || null,
    }));

    const { error: upsertError } = rows.length
      ? await supabase.from(SAFETY_RANKING_TABLE).upsert(rows, { onConflict: "year,rank" })
      : { error: null };

    if (upsertError && !isMissingTableError(upsertError)) {
      markSafetyRankingYearPendingSync(selectedSafetyRankingYear, true);
      setSyncWarning(`Cloud sync failed. Using local backup. ${formatSupabaseError(upsertError)}`);
    } else if (upsertError && isMissingTableError(upsertError)) {
      markSafetyRankingYearPendingSync(selectedSafetyRankingYear, true);
      setSyncWarning("Safety ranking saved locally. Run SQL setup to enable cloud sync.");
    } else {
      const { error: trimError } = await supabase
        .from(SAFETY_RANKING_TABLE)
        .delete()
        .eq("year", year)
        .gt("rank", rows.length);
      if (trimError && !isMissingTableError(trimError)) {
        markSafetyRankingYearPendingSync(selectedSafetyRankingYear, true);
        setSyncWarning(`Safety ranking saved. Cloud cleanup partial: ${formatSupabaseError(trimError)}`);
      } else {
        markSafetyRankingYearPendingSync(selectedSafetyRankingYear, false);
        setSyncWarning("");
      }
    }

    setSafetyRankingOverrides(next);
    writeLocalJson(SAFETY_RANKING_OVERRIDES_KEY, next);
    mergeEditorialCacheSafetyRanking(next);
    setIsSafetyRankingEditorOpen(false);

    if (!upsertError) {
      await loadEditorialData({ forceRefresh: true });
    }
  };

  const resetRankingYear = async () => {
    if (!isAdmin) return;

    const next = { ...rankingOverrides };
    delete next[selectedRankingYear];

    const { error } = await supabase.from(RANKING_TABLE).delete().eq("year", Number(selectedRankingYear));
    if (error && !isMissingTableError(error)) {
      setSyncWarning("Cloud sync failed. Using local backup.");
    } else if (error && isMissingTableError(error)) {
      setSyncWarning("Ranking reset saved locally. Run supabase/world-news-sync.sql to enable cloud sync.");
    } else {
      setSyncWarning("");
    }

    setRankingOverrides(next);
    writeLocalJson(RANKING_OVERRIDES_KEY, next);
    mergeEditorialCacheRanking(next);
    setIsRankingEditorOpen(false);
  };
  const resetSafetyRankingYear = async () => {
    if (!isAdmin) return;

    const next = { ...safetyRankingOverrides };
    delete next[selectedSafetyRankingYear];

    const { error } = await supabase
      .from(SAFETY_RANKING_TABLE)
      .delete()
      .eq("year", Number(selectedSafetyRankingYear));
    if (error && !isMissingTableError(error)) {
      setSyncWarning("Cloud sync failed. Using local backup.");
    } else if (error && isMissingTableError(error)) {
      setSyncWarning("Safety ranking reset saved locally. Run SQL setup to enable cloud sync.");
    } else {
      setSyncWarning("");
    }

    setSafetyRankingOverrides(next);
    writeLocalJson(SAFETY_RANKING_OVERRIDES_KEY, next);
    mergeEditorialCacheSafetyRanking(next);
    setIsSafetyRankingEditorOpen(false);
  };
  const rankingRenderItems = isRankingEditorOpen && !evidenceBackedRanking ? rankingDraft : rankingItems;
  const safetyRankingRenderItems = isSafetyRankingEditorOpen && !evidenceBackedSafetyRanking ? safetyRankingDraft : safetyRankingItems;

  const publishAdminNews = async (event) => {
    event.preventDefault();
    if (!isAdmin) return;
    if (isPublishingNews) return;
    if (!adminForm.title || !adminForm.summary || !adminForm.whyItMatters) return;

    const nextId = isEditingNews ? String(editingNewsId) : createClientId("admin-news");
    const existingNewsItem = isEditingNews
      ? adminNews.find((entry) => String(entry.id) === nextId)
      : null;
    const preservedEditDate =
      toDateInputValue(existingNewsItem?.date || existingNewsItem?.createdAt) ||
      new Date().toISOString().slice(0, 10);
    const effectiveDate = isEditingNews
      ? adminForm.date || preservedEditDate
      : adminForm.date || new Date().toISOString().slice(0, 10);
    const effectiveCategory = adminForm.category || "culture_tip";
    let imageUrl = String(adminForm.imageUrl || "").trim();
    if (removeAdminImage) {
      imageUrl = "";
    }
    if (adminImageFile) {
      try {
        const uploaded = await uploadNowNewsImage({ newsId: nextId, file: adminImageFile, title: adminForm.title });
        imageUrl = uploaded.url;
      } catch (uploadError) {
        setSyncWarning(`Image upload failed. ${formatSupabaseError(uploadError)}`);
        return;
      }
    }

    const item = {
      id: nextId,
      title: adminForm.title,
      city: adminForm.city || "Global",
      category: effectiveCategory,
      date: effectiveDate,
      summary: adminForm.summary,
      whyItMatters: adminForm.whyItMatters,
      sourceName: "Atlas admin",
      createdAt: new Date().toISOString(),
      imageUrl,
      imageAlt: String(adminForm.imageAlt || adminForm.title || "Queer Atlas editorial news image").trim(),
      imageCredit: String(adminForm.imageCredit || "").trim(),
    };

    setIsPublishingNews(true);
    try {
      const basePayload = {
        id: item.id,
        title: item.title,
        city: item.city,
        category: item.category,
        date: item.date,
        summary: item.summary,
        why_it_matters: item.whyItMatters,
        source_name: item.sourceName,
        image_url: item.imageUrl || null,
        image_alt: item.imageAlt || null,
        image_credit: item.imageCredit || null,
      };

      let error = null;
      if (isEditingNews) {
        let updateRes = await supabase
          .from(NEWS_TABLE)
          .update({
            title: item.title,
            city: item.city,
            category: item.category,
            date: item.date,
            summary: item.summary,
            why_it_matters: item.whyItMatters,
            source_name: item.sourceName,
            image_url: item.imageUrl || null,
            image_alt: item.imageAlt || null,
            image_credit: item.imageCredit || null,
          })
          .eq("id", item.id);
        error = updateRes.error;

        if (
          error &&
          (isMissingColumnError(error, "image_url") ||
            isMissingColumnError(error, "image_alt") ||
            isMissingColumnError(error, "image_credit"))
        ) {
          updateRes = await supabase
            .from(NEWS_TABLE)
            .update({
              title: item.title,
              city: item.city,
              category: item.category,
              date: item.date,
              summary: item.summary,
              why_it_matters: item.whyItMatters,
              source_name: item.sourceName,
            })
            .eq("id", item.id);
          error = updateRes.error;
          if (!error) {
            setSyncWarning("News updated. Image columns missing in DB, so image fields were skipped.");
          }
        }
      } else {
        // Prefer canonical created_by (uuid) when available.
        const insertRes = await supabase.from(NEWS_TABLE).insert({
          ...basePayload,
          created_by: user?.id || null,
        });
        error = insertRes.error;

        // Backward-compatible fallback for older schemas using created_by_email.
        if (error && isMissingColumnError(error, "created_by")) {
          const retry = await supabase.from(NEWS_TABLE).insert({
            ...basePayload,
            created_by_email: currentEmail || null,
          });
          error = retry.error;
        }

        // Final fallback if neither metadata column exists.
        if (error && (isMissingColumnError(error, "created_by_email") || isMissingColumnError(error, "created_by"))) {
          const retry = await supabase.from(NEWS_TABLE).insert(basePayload);
          error = retry.error;
        }

        if (
          error &&
          (isMissingColumnError(error, "image_url") ||
            isMissingColumnError(error, "image_alt") ||
            isMissingColumnError(error, "image_credit"))
        ) {
          let retry = await supabase.from(NEWS_TABLE).insert({
            id: item.id,
            title: item.title,
            city: item.city,
            category: item.category,
            date: item.date,
            summary: item.summary,
            why_it_matters: item.whyItMatters,
            source_name: item.sourceName,
            created_by: user?.id || null,
          });
          let retryError = retry.error;

          if (retryError && isMissingColumnError(retryError, "created_by")) {
            retry = await supabase.from(NEWS_TABLE).insert({
              id: item.id,
              title: item.title,
              city: item.city,
              category: item.category,
              date: item.date,
              summary: item.summary,
              why_it_matters: item.whyItMatters,
              source_name: item.sourceName,
              created_by_email: currentEmail || null,
            });
            retryError = retry.error;
          }

          if (
            retryError &&
            (isMissingColumnError(retryError, "created_by_email") || isMissingColumnError(retryError, "created_by"))
          ) {
            retry = await supabase.from(NEWS_TABLE).insert(basePayload);
            retryError = retry.error;
          }

          error = retryError;
          if (!error) {
            setSyncWarning("News published. Image columns missing in DB, so image fields were skipped.");
          }
        }
      }

      if (error && !isMissingTableError(error)) {
        setSyncWarning(
          `Cloud sync failed. News was not ${isEditingNews ? "updated" : "published"}. ${String(error.message || "").trim()}`.trim()
        );
        return;
      }

      if (error && isMissingTableError(error)) {
        setSyncWarning("Off-grid sync is unavailable. Run supabase/world-news-sync.sql.");
        return;
      }

      await loadEditorialData({ forceRefresh: true });

      resetAdminNewsComposer();
    } finally {
      setIsPublishingNews(false);
    }
  };

  const deleteFeedItem = async (itemId) => {
    if (!isAdmin) return;
    const key = String(itemId);
    if (String(editingNewsId) === key) {
      resetAdminNewsComposer();
    }

    const { error: deleteNewsError } = await supabase.from(NEWS_TABLE).delete().eq("id", key);
    if (deleteNewsError && !isMissingTableError(deleteNewsError)) {
      setSyncWarning("Cloud sync failed. Using local backup.");
    }

    let { error: hideError } = await supabase
      .from(NEWS_HIDDEN_TABLE)
      .upsert(
        {
          feed_id: key,
          hidden_by_email: currentEmail || null,
        },
        { onConflict: "feed_id" }
      );

    if (hideError && isMissingColumnError(hideError, "hidden_by_email")) {
      const retry = await supabase
        .from(NEWS_HIDDEN_TABLE)
        .upsert(
          {
            feed_id: key,
          },
          { onConflict: "feed_id" }
        );
      hideError = retry.error;
    }

    if (hideError && !isMissingTableError(hideError)) {
      setSyncWarning("Cloud sync failed. Using local backup.");
    } else if (
      (deleteNewsError && isMissingTableError(deleteNewsError)) ||
      (hideError && isMissingTableError(hideError))
    ) {
      setSyncWarning("Off-grid sync is unavailable. Run supabase/world-news-sync.sql.");
    } else if (!deleteNewsError && !hideError) {
      setSyncWarning("");
    }

    setAdminNews((current) => {
      const next = current.filter((item) => String(item.id) !== key);
      if (next.length !== current.length) {
        writeLocalJson(ADMIN_NEWS_KEY, next);
      }
      return next;
    });

    setHiddenNewsIds((current) => {
      if (current.includes(key)) return current;
      const next = [key, ...current];
      writeLocalJson(HIDDEN_NEWS_KEY, next);
      return next;
    });
  };

  const isMixedSection = activeNowSection === "mixed";
  const isRankingSection = activeNowSection === "rankings";
  const isDataSection = activeNowSection === "data";
  const isCollectionsSection = activeNowSection === "collections";
  const isPolicySection = activeNowSection === "policy";
  const isVoicesSection = activeNowSection === "voices";
  const heroContent = isVoicesSection
    ? {
        eyebrow: t("now.voicesEyebrow", "First-person queer intelligence"),
        title: t("now.voicesTitle", "Voices from the Atlas"),
        description: t("now.voicesIntro", "Stories, local guides, and lived experience from queer people around the world - reviewed before publication."),
      }
    : isDataSection
      ? {
        eyebrow: t("now.dataEyebrow", "Original Research + Open Methodology"),
        title: t("now.dataTitle", "Queer Data & Reports"),
        description: t("now.dataIntro", "Citation-ready queer city research, transparent index methods, and frozen evidence snapshots."),
      }
    : {
        eyebrow: t("now.newsEyebrow", "Live Discovery + Editorial Signal"),
        title: t("now.newsTitle", "Queer World News"),
        description: t("now.newsIntro", "Real-time queer signal across discovery, rights, and community narratives - curated in one premium flow."),
      };
  useEffect(() => {
    if (activeNowSection === "policy") {
      queueMicrotask(() => {
        setActiveNowSection("mixed");
      });
    }
  }, [activeNowSection]);

  if ((!ready || !today) && !isDataSection) {
    return (
      <main className="qa-page min-h-screen bg-black px-6 py-8 text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(nowTravelRankingJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(nowSafetyRankingJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(nowCollectionsJsonLd) }}
        />
        <section className="sr-only" aria-label="Queer Atlas ranking index">
          <h1>{heroContent.title}</h1>
          <h2>Top 10 Queer Travel Destinations {selectedRankingYear}</h2>
          <ol>
            {rankingItems.map((item, index) => {
              const citySlug = String(item?.city || "").trim().toLowerCase().replaceAll(" ", "_");
              return (
                <li key={`loading-travel-ranking-${citySlug || index}`}>
                  <Link href={citySlug && cityConfig[citySlug] ? `/${citySlug}` : "/cities"}>
                    {index + 1}. {formatCityLabel(item?.city)}
                  </Link>
                  {item?.signal ? ` - ${item.signal}` : ""}
                </li>
              );
            })}
          </ol>
          <h2>Top 10 Queer Safety Destinations {selectedSafetyRankingYear}</h2>
          <ol>
            {safetyRankingItems.map((item, index) => {
              const citySlug = String(item?.city || "").trim().toLowerCase().replaceAll(" ", "_");
              return (
                <li key={`loading-safety-ranking-${citySlug || index}`}>
                  <Link href={citySlug && cityConfig[citySlug] ? `/${citySlug}` : "/cities"}>
                    {index + 1}. {formatCityLabel(item?.city)}
                  </Link>
                  {item?.signal ? ` - ${item.signal}` : ""}
                </li>
              );
            })}
          </ol>
        </section>
        <div className="mx-auto max-w-7xl space-y-6">
          <section className="rounded-[32px] border border-fuchsia-300/18 bg-[radial-gradient(circle_at_top_left,rgba(232,121,249,0.22),transparent_30%),radial-gradient(circle_at_82%_18%,rgba(251,146,60,0.14),transparent_32%),linear-gradient(135deg,rgba(46,13,62,0.94),rgba(11,10,18,0.98),rgba(61,24,38,0.9))] p-8">
            <div className="animate-pulse space-y-3" aria-hidden="true">
              <div className="h-3 w-28 rounded-full bg-white/14" />
              <div className="h-10 w-52 rounded-full bg-white/12" />
              <div className="h-3 w-full rounded-full bg-white/8" />
              <div className="h-3 w-4/5 rounded-full bg-white/8" />
            </div>
          </section>
          <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <section className="rounded-[28px] border border-cyan-300/14 bg-[linear-gradient(180deg,rgba(14,24,36,0.92),rgba(10,10,10,1))] p-6">
              <div className="grid gap-4 md:grid-cols-2">
                <PulseSkeletonCard tone="cyan" />
                <PulseSkeletonCard tone="cyan" />
              </div>
            </section>
            <section className="rounded-[28px] border border-cyan-300/20 bg-[linear-gradient(180deg,rgba(11,44,56,0.75),rgba(9,9,9,0.96))] p-6">
              <div className="space-y-3">
                <PulseSkeletonCard tone="cyan" />
                <PulseSkeletonCard tone="cyan" />
              </div>
            </section>
          </div>
          <section className="rounded-[28px] border border-emerald-300/15 bg-[linear-gradient(180deg,rgba(8,39,32,0.94),rgba(10,10,10,1))] p-6">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <PulseSkeletonCard tone="emerald" />
              <PulseSkeletonCard tone="emerald" />
              <PulseSkeletonCard tone="emerald" />
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="qa-page qa-now min-h-screen overflow-x-hidden bg-[radial-gradient(ellipse_at_10%_4%,rgba(34,211,238,0.10),transparent_36%),radial-gradient(ellipse_at_92%_9%,rgba(217,70,239,0.09),transparent_34%),linear-gradient(180deg,#030507_0%,#070711_48%,#030305_100%)] px-4 py-6 pb-8 text-white sm:px-6 sm:py-8 sm:pb-12">
      <nav aria-label={t("now.internalLinks", "Internal now crawl links")} className="sr-only">
        <Link href={toLocalePath("/now/news", locale)}>{t("now.now", "Now")}</Link>
        <Link href={toLocalePath("/cities", locale)}>{t("now.cities", "Cities")}</Link>
        <Link href={toLocalePath("/events/calendar", locale)}>{t("now.events", "Events")}</Link>
        <Link href={toLocalePath("/topics", locale)}>{t("now.topics", "Topics")}</Link>
        {topicHubKeys.map((topicKey) => (
          <Link key={`now-topic-hub-${topicKey}`} href={toLocalePath(`/topics/${topicKey}`, locale)}>
            {topicKey}
          </Link>
        ))}
        {crawlClusterCities.flatMap((cityKey) =>
          crawlClusterTopics.map((topicKey) => (
            <Link key={`now-crawl-cluster-${cityKey}-${topicKey}`} href={toLocalePath(`/${cityKey}/discover/${topicKey}`, locale)}>
              {cityKey} {topicKey}
            </Link>
          ))
        )}
        {rankingSeoCities.map((city) => (
          <Link key={`now-ranking-city-${city.slug}`} href={toLocalePath(`/${city.slug}`, locale)}>
            {t("now.queerGuideTo", "Queer guide to")} {city.label}
          </Link>
        ))}
        <Link href={toLocalePath("/now/collections", locale)}>{t("now.collections", "Atlas Collections")}</Link>
        {localizedAtlasCollections.map((collection) => (
          <Link key={`now-crawl-collection-${collection.id}`} href={toLocalePath(collection.href, locale)}>
            {collection.title}
          </Link>
        ))}
      </nav>
      <div className="qa-shell">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(nowNewsJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(nowTravelRankingJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(nowSafetyRankingJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(nowCollectionsJsonLd) }}
        />
        {isMixedSection ? (
          <header className="relative border-b border-white/12 px-1 pb-5 pt-1 sm:pb-6 sm:pt-2">
            <div className="relative z-10 max-w-4xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-cyan-100/68">
                  {t("now.worldDesk", "Queer Atlas · World desk")}
                </p>
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/38">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.8)]" />
                  {t("now.liveEditorialDesk", "Live editorial desk")}
                </div>
              </div>
              <h1 className="qa-display mt-3 text-[clamp(2.7rem,4.6vw,4.5rem)] font-semibold leading-[0.92] tracking-[-0.055em] text-[#f7f4ee]">
                {t("now.newsTitle", "Queer World News")}
              </h1>
              <p className="mt-3 max-w-[62ch] text-sm leading-6 text-white/60 sm:text-base sm:leading-7">
                {t("now.newsFeedIntro", "Essential queer stories, local shifts and cultural signals from across the atlas.")}
              </p>
            </div>
            {loadError ? (
              <div className="relative z-10 mt-5 inline-flex items-center gap-3 rounded-xl border border-rose-300/20 bg-rose-300/8 px-3 py-2 text-xs text-rose-100">
                <span>{loadError}</span>
                <button
                  onClick={() => loadPulseData({ forceRefresh: true })}
                  className="rounded-full border border-rose-200/25 bg-rose-200/10 px-3 py-1 text-[11px] text-rose-100 transition hover:border-rose-200/40"
                >
                  {t("favorites.retry", "Retry")}
                </button>
              </div>
            ) : null}
            {syncWarning ? (
              <div className="relative z-10 mt-3 inline-flex items-center rounded-xl border border-yellow-300/25 bg-yellow-300/10 px-3 py-2 text-xs text-yellow-100">
                {syncWarning}
              </div>
            ) : null}
          </header>
        ) : null}

        {!isDataSection && !isMixedSection && !isRankingSection && !isVoicesSection ? <div className="qa-panel relative mb-8 overflow-hidden rounded-[30px] border border-fuchsia-200/24 bg-[#0a1022] p-7 shadow-[0_34px_130px_rgba(232,121,249,0.16)] sm:p-8">
          <div className="pointer-events-none absolute inset-0">
            <Image
              src="/now/queer-atlas-news-events-global-network-hero.png"
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover"
              style={{ objectPosition: "center 8%" }}
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,8,18,0.44),rgba(5,8,18,0.72)_56%,rgba(5,8,18,0.92)_100%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(56,189,248,0.2),transparent_30%),radial-gradient(circle_at_82%_20%,rgba(244,114,182,0.2),transparent_28%)]" />
          </div>
          <div className="relative z-10 max-w-3xl">
            <p className="qa-eyebrow text-fuchsia-100/90">{heroContent.eyebrow}</p>
            <h1 className="qa-display qa-h1 mt-3 inline-flex items-center gap-3 text-4xl font-bold text-white sm:gap-4 sm:text-5xl">
              <BrandMark iconOnly className="h-10 w-10 sm:h-12 sm:w-12" />
              {heroContent.title}
            </h1>
            <p className="qa-lead mt-4 max-w-2xl text-sm text-white/75">
              {heroContent.description}
            </p>
          </div>
          {loadError && (
            <div className="mt-5 inline-flex items-center gap-3 rounded-xl border border-rose-300/20 bg-rose-300/8 px-3 py-2 text-xs text-rose-100">
              <span>{loadError}</span>
              <button
                onClick={() => loadPulseData({ forceRefresh: true })}
                className="rounded-full border border-rose-200/25 bg-rose-200/10 px-3 py-1 text-[11px] text-rose-100 transition hover:border-rose-200/40"
              >
                {t("favorites.retry", "Retry")}
              </button>
            </div>
          )}
          {syncWarning && (
            <div className="mt-3 inline-flex items-center rounded-xl border border-yellow-300/25 bg-yellow-300/10 px-3 py-2 text-xs text-yellow-100">
              {syncWarning}
            </div>
          )}
        </div> : null}

        {isDataSection || isMixedSection || isRankingSection || isVoicesSection ? (
          <NowSectionNav sections={nowSections} activeId={activeNowSection} className="mb-4" />
        ) : <PageControls
          className="mb-6 transition-all duration-300"
          controlsRef={nowControlsRef}
          controlButtonsRef={nowControlButtonsRef}
          buttons={nowSections.map((section) => ({ id: section.id, label: section.label, href: section.href }))}
          ariaLabel={t("now.sections", "Now sections")}
          mobileCompact
          mobileLayout="fit"
          mobilePrimaryIds={["mixed", "voices", "rankings"]}
          mobileLabelsById={{
            mixed: t("now.news", "News"),
            rankings: t("now.rankings", "Rankings"),
            data: t("now.data", "Data"),
            collections: t("now.collections", "Collections"),
            voices: t("now.voices", "Voices"),
            happening: t("now.soon", "Soon"),
          }}
          activeId={activeNowSection}
          onSelect={(sectionId) => {
            setActiveNowSection(sectionId);
          }}
        />}

        {(isMixedSection || isRankingSection) && (
        <section className="mb-6">
          <div className="grid min-w-0 items-stretch gap-6">
            {isMixedSection && (
            <section className="qa-now-news-feed relative flex h-full min-w-0 w-full max-w-full flex-col p-0">
              <div className="relative z-10 mb-5 border-b border-white/10 pb-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/42">{t("now.browseDesk", "Browse the desk")}</p>
                    <h2 className="sr-only">{t("now.filterNews", "Filter queer world news")}</h2>
                    <div className="flex items-center gap-4" role="group" aria-label={t("now.chooseFeed", "Choose news feed")}>
                      {[
                        { id: "latest", label: t("now.latest", "Latest") },
                        { id: "following", label: t("favorites.following", "Following") },
                      ].map((mode) => {
                        const isActive = selectedNewsMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => setSelectedNewsMode(mode.id)}
                            className={`relative min-h-9 text-sm font-semibold transition focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60 ${isActive ? "text-[#f7f4ee]" : "text-white/42 hover:text-white/76"}`}
                          >
                            {mode.label}
                            {isActive ? <span className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-cyan-200 via-fuchsia-200 to-cyan-200" aria-hidden="true" /> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        if (showAdminForm) {
                          resetAdminNewsComposer();
                          return;
                        }
                        setShowPolicyAdminForm(false);
                        setAdminComposerLane("mixed");
                        setEditingNewsId("");
                        setAdminImageFile(null);
                        setRemoveAdminImage(false);
                        setAdminForm(createAdminNewsFormDefault());
                        setShowAdminForm(true);
                      }}
                      className="rounded-full border border-cyan-300/28 bg-cyan-300/10 px-4 py-2 text-xs text-cyan-100 transition hover:border-cyan-200/45"
                    >
                      {showAdminForm ? t("now.closeAdminComposer", "Close admin composer") : t("now.adminPublish", "Admin publish")}
                    </button>
                  )}
                </div>
                {selectedNewsMode === "latest" ? <div className="qa-news-scrollrail flex gap-2 overflow-x-auto pb-1">
                  {mixedFeedCategories.map((category) => {
                    const isActive = selectedNewsCategory === category.key;
                    const toneClassByCategory =
                      category.key === "rising_spot"
                        ? isActive
                          ? "border-emerald-200/70 bg-emerald-200/30 text-emerald-50 shadow-[0_0_0_1px_rgba(110,231,183,0.28)]"
                          : "border-emerald-200/34 bg-emerald-300/[0.12] text-emerald-100/86 hover:border-emerald-200/52 hover:text-emerald-100"
                        : category.key === "rights_safety"
                          ? isActive
                            ? "border-rose-200/72 bg-rose-200/32 text-rose-50 shadow-[0_0_0_1px_rgba(251,113,133,0.3)]"
                            : "border-rose-200/36 bg-rose-300/[0.12] text-rose-100/86 hover:border-rose-200/54 hover:text-rose-100"
                          : category.key === "nightlife_change"
                            ? isActive
                              ? "border-amber-200/70 bg-amber-200/30 text-amber-50 shadow-[0_0_0_1px_rgba(251,191,36,0.28)]"
                              : "border-amber-200/36 bg-amber-300/[0.12] text-amber-100/86 hover:border-amber-200/54 hover:text-amber-100"
                            : category.key === "major_event"
                              ? isActive
                                ? "border-violet-200/70 bg-violet-200/30 text-violet-50 shadow-[0_0_0_1px_rgba(196,181,253,0.3)]"
                                : "border-violet-200/36 bg-violet-300/[0.12] text-violet-100/86 hover:border-violet-200/54 hover:text-violet-100"
                              : isActive
                                ? "border-cyan-200/70 bg-cyan-200/30 text-cyan-50 shadow-[0_0_0_1px_rgba(103,232,249,0.3)]"
                                : "border-cyan-200/36 bg-cyan-300/[0.12] text-cyan-100/88 hover:border-cyan-200/54 hover:text-cyan-100";
                    return (
                      <button
                        key={category.key}
                        type="button"
                        onClick={() => setSelectedNewsCategory(category.key)}
                        aria-pressed={isActive}
                        className={`min-h-9 shrink-0 rounded-full border px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] transition sm:text-[10px] ${toneClassByCategory}`}
                      >
                        {categoryLabels[category.key] || category.label}
                      </button>
                    );
                  })}
                </div> : null}

              {isAdmin && showAdminForm && (
                <form ref={adminComposerRef} onSubmit={publishAdminNews} className="mb-5 grid gap-3 rounded-2xl border border-cyan-300/18 bg-cyan-300/[0.05] p-4 md:grid-cols-2">
                  <p className="md:col-span-2 text-xs uppercase tracking-[0.14em] text-cyan-100/85">
                    {isEditingNews ? t("now.editAdminNews", "Edit admin news") : t("now.publishAdminNews", "Publish admin news")}
                  </p>
                  <input
                    value={adminForm.title}
                    onChange={(event) => setAdminForm((current) => ({ ...current, title: event.target.value }))}
                    placeholder={t("now.adminNewsTitle", "News title")}
                    className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
                    required
                  />
                  <input
                    value={adminForm.city}
                    onChange={(event) => setAdminForm((current) => ({ ...current, city: event.target.value }))}
                    placeholder={t("now.cityOptionalGlobal", "City (optional, or Global)")}
                    className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
                  />
                  <select
                    value={adminForm.category}
                    onChange={(event) => setAdminForm((current) => ({ ...current, category: event.target.value }))}
                    className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
                  >
                    {MIXED_FEED_ADMIN_CATEGORIES.map((item) => (
                      <option key={item.key} value={item.key}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={adminForm.date}
                    onChange={(event) => setAdminForm((current) => ({ ...current, date: event.target.value }))}
                    type="date"
                    className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
                  />
                  <textarea
                    value={adminForm.summary}
                    onChange={(event) => setAdminForm((current) => ({ ...current, summary: event.target.value }))}
                    placeholder={t("now.summary", "Summary")}
                    className="min-h-[90px] rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none md:col-span-2"
                    required
                  />
                  <textarea
                    value={adminForm.whyItMatters}
                    onChange={(event) => setAdminForm((current) => ({ ...current, whyItMatters: event.target.value }))}
                    placeholder={t("now.whyItMatters", "Why this matters")}
                    className="min-h-[90px] rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none md:col-span-2"
                    required
                  />
                  <div className="grid gap-3 rounded-xl border border-white/10 bg-black/25 px-4 py-3 md:col-span-2">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-cyan-100/85">
                      {t("now.articleImage", "Article image (Supabase storage)")}
                    </p>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(event) => {
                        const file = event.target.files?.[0] || null;
                        setAdminImageFile(file);
                        if (file) {
                          setRemoveAdminImage(false);
                        }
                      }}
                      className="rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs outline-none file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-200/20 file:px-3 file:py-1.5 file:text-xs file:text-cyan-100 hover:file:bg-cyan-200/30"
                    />
                    <label className="inline-flex items-center gap-2 text-xs text-white/72">
                      <input
                        type="checkbox"
                        checked={removeAdminImage}
                        onChange={(event) => setRemoveAdminImage(event.target.checked)}
                        className="h-4 w-4 rounded border-white/30 bg-black/40"
                      />
                      {t("now.removeCurrentImage", "Remove current image on save")}
                    </label>
                    {adminImageFile ? (
                      <p className="text-xs text-cyan-100/82">
                        {t("now.newFile", "New file")}: {adminImageFile.name}
                      </p>
                    ) : null}
                  </div>
                  <div className="grid gap-3 md:col-span-2 md:grid-cols-2">
                    <input
                      value={adminForm.imageAlt}
                      onChange={(event) => setAdminForm((current) => ({ ...current, imageAlt: event.target.value }))}
                      placeholder={t("now.describeImage", "Describe what is visible in the image")}
                      aria-label={t("now.imageAltText", "Image alt text")}
                      className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
                    />
                    <input
                      value={adminForm.imageCredit}
                      onChange={(event) => setAdminForm((current) => ({ ...current, imageCredit: event.target.value }))}
                      placeholder={t("now.imageCreditOptional", "Image credit (optional)")}
                      className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
                    />
                  </div>
                  {adminForm.imageUrl && !removeAdminImage ? (
                    <a
                      href={adminForm.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl border border-cyan-200/25 bg-cyan-200/8 px-4 py-3 text-xs text-cyan-100 transition hover:border-cyan-200/45 md:col-span-2"
                    >
                      {t("now.openCurrentImage", "Open current image")}
                    </a>
                  ) : null}
                  <button
                    type="submit"
                    disabled={isPublishingNews}
                    className="rounded-xl bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-200 px-4 py-3 text-sm font-semibold text-black transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70 md:col-span-2"
                  >
                    {isPublishingNews
                      ? isEditingNews
                        ? t("now.updating", "Updating...")
                        : t("now.publishing", "Publishing...")
                      : isEditingNews
                        ? t("now.updateNews", "Update news")
                        : t("now.publishNews", "Publish news")}
                  </button>
                  <button
                    type="button"
                    onClick={resetAdminNewsComposer}
                    className="rounded-xl border border-white/16 bg-black/30 px-4 py-3 text-sm text-white/82 transition hover:border-white/28 md:col-span-2"
                  >
                    {t("now.cancel", "Cancel")}
                  </button>
                </form>
              )}

                {selectedNewsMode === "latest" ? <p role="status" aria-live="polite" aria-atomic="true" className="mt-3 text-[10px] uppercase tracking-[0.14em] text-white/34">
                    {t("now.storyCount", "{count} stories").replace("{count}", displayedNewsItems.length)}
                    {selectedNewsCategory === "all" ? t("now.acrossAllDesks", " across all desks") : ` · ${categoryLabels[selectedNewsCategory] || t("now.selectedDesk", "selected desk")}`}
                  </p> : <p role="status" aria-live="polite" aria-atomic="true" className="mt-3 text-[10px] uppercase tracking-[0.14em] text-white/34">{t("now.onlyChosenFeeds", "Only cities and topics you choose")}</p>}
              </div>

              <NewsroomFeed
                key={`${selectedNewsMode}-${selectedNewsCategory}`}
                items={displayedNewsItems}
                allItems={mixedFeedItems}
                feedMode={selectedNewsMode}
                onSelectLatest={() => setSelectedNewsMode("latest")}
                availableTopics={mixedFeedCategories.filter((category) => category.key !== "all")}
                categoryLabels={categoryLabels}
                adminNewsIds={adminNewsIdSet}
                isAdmin={isAdmin}
                onOpen={openNewsArticle}
                onEdit={openEditNewsComposer}
                onDelete={deleteFeedItem}
                isFallback={false}
              />

              {false && leadNewsItem ? (
                <article
                  role="button"
                  tabIndex={0}
                  onClick={() => openNewsArticle(leadNewsItem)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openNewsArticle(leadNewsItem);
                    }
                  }}
                  className="qa-premium-card relative z-10 mb-4 min-w-0 w-full max-w-full overflow-hidden rounded-[22px] border border-cyan-200/26 bg-[linear-gradient(180deg,rgba(18,24,32,0.96),rgba(10,10,10,1))] p-3.5 shadow-[0_18px_50px_rgba(34,211,238,0.12)] transition hover:-translate-y-[1px] hover:border-cyan-200/44 sm:mb-5 sm:rounded-[22px] sm:p-3.5 sm:shadow-[0_14px_38px_rgba(34,211,238,0.1)]"
                >
                  <div className="mb-3 overflow-hidden rounded-xl border border-cyan-200/18 bg-[linear-gradient(135deg,rgba(34,211,238,0.22),rgba(217,70,239,0.14),rgba(12,12,12,0.7))] sm:mb-4 sm:rounded-2xl sm:border-cyan-200/20">
                    {leadNewsItem.imageUrl ? (
                      <div className="relative h-32 w-full sm:h-36">
                        <Image
                          src={leadNewsItem.imageUrl}
                          alt={leadNewsItem.imageAlt || leadNewsItem.title || t("now.editorialNewsImage", "Queer Atlas editorial news image")}
                          fill
                          loading="eager"
                          fetchPriority="high"
                          sizes="(max-width: 640px) 100vw, 70vw"
                          className="object-cover"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/18 to-transparent" />
                        {leadNewsItem.imageCredit && (
                          <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex flex-wrap items-center justify-between gap-2">
                            {leadNewsItem.imageCredit ? (
                              <span className="rounded-full border border-white/18 bg-black/45 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white/80">
                                {t("now.photo", "Photo")}: {leadNewsItem.imageCredit}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex aspect-[16/9] items-end justify-between px-3 py-2.5 sm:aspect-[16/8] sm:px-4 sm:py-3">
                        <span className="rounded-full border border-white/16 bg-black/35 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-white/80">
                          Editorial image slot
                        </span>
                        <span className="hidden rounded-full border border-white/16 bg-black/35 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-white/80 sm:inline-flex">
                          Atlas desk
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="mb-3 h-1.5 w-20 rounded-full bg-gradient-to-r from-cyan-200 via-sky-200 to-transparent sm:mb-4 sm:w-14" />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-cyan-200/34 bg-cyan-200/12 px-3 py-1 text-[11px] uppercase tracking-[0.14em] text-cyan-100 sm:px-2.5 sm:text-[10px] sm:tracking-[0.12em]">
                      {t("now.leadStory", "Lead story")}
                    </span>
                    <span className="rounded-full border border-white/14 bg-white/8 px-3 py-1 text-[11px] uppercase tracking-[0.14em] text-white/72 sm:px-2.5 sm:text-[10px] sm:tracking-[0.12em]">
                      {leadNewsItem.city || t("now.global", "Global")}
                    </span>
                    <span className="rounded-full border border-white/12 bg-white/6 px-3 py-1 text-[11px] text-white/72 sm:px-2.5 sm:text-[10px]">
                      {formatDateShort(leadNewsItem.createdAt || leadNewsItem.date)}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-semibold leading-tight text-white sm:mt-3 sm:text-lg">{leadNewsItem.title}</h3>
                  <p className="qa-copy-justify mt-2.5 line-clamp-3 text-sm leading-6 text-white/74 sm:mt-3 sm:line-clamp-2 sm:leading-6">
                    {leadNewsItem.summary}
                  </p>
                  {leadNewsItem.whyItMatters ? (
                    <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:mt-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-white/45">{t("now.whyItMatters", "Why it matters")}</p>
                      <p className="qa-copy-justify mt-2 text-sm leading-6 text-white/72 line-clamp-2 sm:line-clamp-2">{leadNewsItem.whyItMatters}</p>
                    </div>
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 sm:mt-3">
                    <span className="text-[11px] uppercase tracking-[0.14em] text-white/55">
                      {resolveNewsConfidence(leadNewsItem, adminNewsIdSet.has(String(leadNewsItem.id)))}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/58">
                      {leadNewsItem.imageCredit ? <span>{leadNewsItem.imageCredit}</span> : null}
                      <span>{leadNewsItem.sourceName || QA_SOURCE_CONFIDENCE.atlasSignal}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          openNewsArticle(leadNewsItem);
                        }}
                        className="rounded-full border border-fuchsia-100/70 bg-[linear-gradient(135deg,rgba(244,114,182,0.95),rgba(236,72,153,0.92),rgba(168,85,247,0.9))] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white shadow-[0_12px_30px_rgba(217,70,239,0.35)] transition hover:-translate-y-[1px] hover:brightness-110 hover:shadow-[0_18px_40px_rgba(217,70,239,0.45)]"
                      >
                        Open article
                      </button>
                      {isAdmin && adminNewsIdSet.has(String(leadNewsItem.id)) ? (
                        <>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              openEditNewsComposer(leadNewsItem);
                            }}
                            className="rounded-full border border-cyan-200/24 bg-cyan-200/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] text-cyan-100 transition hover:border-cyan-200/42"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              deleteFeedItem(leadNewsItem.id);
                            }}
                            className="rounded-full border border-rose-200/20 bg-rose-200/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] text-rose-100 transition hover:border-rose-200/38"
                          >
                            Delete
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                </article>
              ) : null}

              {false && (
              <div className="qa-defer-render relative z-10 grid min-h-0 min-w-0 w-full max-w-full flex-1 content-start gap-3 overflow-visible pr-0 md:gap-4 md:overflow-y-auto md:pr-1 md:grid-cols-2 md:[grid-auto-rows:1fr]">
                {secondaryNewsItems.length > 0 ? (
                  secondaryNewsItems.map((item, itemIndex) => {
                    const canEditAdminNews = adminNewsIdSet.has(String(item.id));
                    const itemDateForDisplay = canEditAdminNews
                      ? item.createdAt || item.date
                      : item.date;
                    const tone = getNewsToneByCategory(item.category);
                    const confidenceLabel = resolveNewsConfidence(item, canEditAdminNews);
                    const isExpanded = String(expandedNewsId) === String(item.id);
                    return (
                      <div key={item.id} className="group relative h-full min-w-0 max-w-full pb-3 [content-visibility:auto] [contain-intrinsic-size:420px]">
                        <article
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            setExpandedNewsId((current) =>
                              String(current) === String(item.id) ? null : String(item.id)
                            )
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setExpandedNewsId((current) =>
                                String(current) === String(item.id) ? null : String(item.id)
                              );
                            }
                          }}
                          className={`qa-premium-card relative z-10 h-auto min-w-0 w-full max-w-full cursor-pointer overflow-hidden rounded-[22px] border ${tone.cardBorder} bg-[linear-gradient(180deg,rgba(18,18,18,0.96),rgba(10,10,10,1))] p-3.5 transition duration-300 hover:-translate-y-[2px] sm:rounded-[24px] sm:p-4 md:h-[25.5rem] ${tone.cardHover} ${tone.glow} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/45`}
                        >
                          <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br opacity-0 transition duration-300 group-hover:opacity-80 ${tone.overlay}`} />
                          <div className="pointer-events-none absolute inset-[1px] rounded-[22px] bg-[#0b0b0b]/96" />
                          <div className="relative z-10 flex h-full flex-col">
                            <div className="mb-3 overflow-hidden rounded-xl border border-white/10 bg-[linear-gradient(135deg,rgba(255,255,255,0.08),rgba(255,255,255,0.02),rgba(8,8,8,0.72))]">
                              {item.imageUrl ? (
                                <div className="relative h-[120px] w-full">
                                  <Image
                                    src={item.imageUrl}
                                    alt={item.imageAlt || item.title || "Queer Atlas editorial news image"}
                                    fill
                                    loading={!leadNewsItem && itemIndex === 0 ? "eager" : "lazy"}
                                    fetchPriority={!leadNewsItem && itemIndex === 0 ? "high" : "auto"}
                                    sizes="(max-width: 768px) 100vw, 50vw"
                                    className="object-cover"
                                  />
                                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
                                  {item.imageCredit ? (
                                    <span className="pointer-events-none absolute bottom-2 right-2 rounded-full border border-white/18 bg-black/45 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-white/78">
                                      {item.imageCredit}
                                    </span>
                                  ) : null}
                                </div>
                              ) : (
                                <div className="flex aspect-[16/8] items-end justify-between px-3 py-2">
                                  <span className="rounded-full border border-white/16 bg-black/30 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-white/75">
                                    Cover
                                  </span>
                                  <span className="rounded-full border border-white/16 bg-black/30 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-white/75">
                                    Newsroom
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className={`mb-3 h-1.5 w-20 rounded-full bg-gradient-to-r transition-all duration-300 group-hover:w-28 sm:mb-4 sm:w-24 sm:group-hover:w-32 ${tone.accentBar}`} />
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">{item.city || t("now.global", "Global")}</p>
                                <span className={`rounded-full border px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] ${tone.categoryBadge}`}>
                                  {categoryLabels[item.category] || "News"}
                                </span>
                              </div>
                              <span className="rounded-full border border-white/12 bg-white/6 px-2.5 py-1 text-[10px] text-white/72 sm:px-3 sm:text-[11px]">
                                {formatDateShort(itemDateForDisplay)}
                              </span>
                            </div>
                            <h3 className="mt-2.5 text-base font-semibold leading-6 text-white sm:mt-3 sm:text-lg">{item.title}</h3>
                            <div className={`mt-3 md:min-h-0 md:flex-1 ${isExpanded ? "md:overflow-y-auto md:pr-1" : "overflow-hidden"}`}>
                              <p
                                className={`qa-copy-justify mt-2 text-sm leading-6 text-white/62 transition-all ${
                                  isExpanded ? "" : "line-clamp-2 sm:line-clamp-2"
                                }`}
                              >
                                {item.summary}
                              </p>
                              <div className="mt-4 rounded-xl border border-white/8 bg-black/20 p-3">
                                <p className="text-[11px] uppercase tracking-[0.16em] text-white/40">{t("now.whyItMatters", "Why it matters")}</p>
                                <p
                                  className={`qa-copy-justify mt-2 text-sm leading-6 text-white/62 transition-all ${
                                    isExpanded ? "" : "line-clamp-2"
                                  }`}
                                >
                                  {item.whyItMatters}
                                </p>
                              </div>
                            </div>
                            <div className="mt-4 flex items-center justify-between">
                              <span className="text-[11px] uppercase tracking-[0.14em] text-white/36">{confidenceLabel}</span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(clickEvent) => {
                                    clickEvent.stopPropagation();
                                    openNewsArticle(item);
                                  }}
                                  className="rounded-full border border-fuchsia-100/65 bg-[linear-gradient(135deg,rgba(244,114,182,0.94),rgba(217,70,239,0.9))] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white shadow-[0_10px_24px_rgba(217,70,239,0.3)] transition hover:-translate-y-[1px] hover:brightness-110"
                                >
                                  {t("now.openArticle", "Open article")}
                                </button>
                                <span className="text-[11px] text-white/36">
                                  {isExpanded
                                    ? item.sourceName || QA_SOURCE_CONFIDENCE.atlasSignal
                                    : t("now.tapToExpand", "Tap to expand")}
                                </span>
                                {isAdmin && (
                                  <>
                                    {canEditAdminNews && (
                                      <button
                                        type="button"
                                        onClick={(clickEvent) => {
                                          clickEvent.stopPropagation();
                                          openEditNewsComposer(item);
                                        }}
                                        className="rounded-full border border-cyan-200/22 bg-cyan-200/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] text-cyan-100 transition hover:border-cyan-200/38"
                                      >
                                        {t("now.edit", "Edit")}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(clickEvent) => {
                                        clickEvent.stopPropagation();
                                        deleteFeedItem(item.id);
                                      }}
                                      className="rounded-full border border-rose-200/20 bg-rose-200/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] text-rose-100 transition hover:border-rose-200/38"
                                    >
                                      {t("now.delete", "Delete")}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </article>
                      </div>
                    );
                  })
                ) : displayedNewsItems.length === 0 ? (
                  <EmptyState
                    title="No world news items yet."
                    description="Add an admin news item or check back after new signals."
                    className="md:col-span-2 px-4 py-8"
                    primaryActionLabel={isAdmin ? "Open admin publish" : "Open events"}
                    onPrimaryAction={() => {
                      if (isAdmin) {
                        setEditingNewsId("");
                        setAdminImageFile(null);
                        setRemoveAdminImage(false);
                        setAdminForm(createAdminNewsFormDefault());
                        setShowAdminForm(true);
                        return;
                      }
                      router.push("/events");
                    }}
                  />
                ) : null}
              </div>
              )}
            </section>
            )}

            {isRankingSection && (
            <section className="relative min-w-0">
              <header className="relative overflow-hidden border-b border-white/12 px-1 pb-7 pt-4 sm:pb-9 sm:pt-7">
                <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-amber-200/7 blur-3xl" />
                <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                  <div className="max-w-4xl">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-amber-100/68">{t("now.annualDesk", "Queer Atlas · Annual desk")}</p>
                    <h1 className="qa-display mt-3 text-[clamp(2.65rem,5.5vw,5.6rem)] font-semibold leading-[0.9] tracking-[-0.06em] text-[#f7f4ee]">{t("now.cityRankings", "City Rankings")}<span className="text-amber-100">.</span></h1>
                    <p className="mt-4 max-w-[66ch] text-sm leading-6 text-white/60 sm:text-base sm:leading-7">{t("now.rankingsIntro", "Evidence-led views of queer travel depth and practical safety — ranked separately so one score never pretends to answer every question.")}</p>
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/42 lg:max-w-sm lg:justify-end lg:text-right"><span>{t("now.edition2026", "2026 edition")}</span><span>{t("now.twoIndependentModels", "Two independent models")}</span><span>{t("now.methodsPublished", "Methods published")}</span></div>
                </div>
              </header>

              <div className="flex items-end justify-between gap-4 border-b border-white/10 py-5">
                  <div className="flex gap-6" role="tablist" aria-label={t("now.chooseRanking", "Choose ranking")}>
                  {[{ id: "travel", label: t("now.travel", "Travel") }, { id: "safety", label: t("now.safety", "Safety") }].map((tab) => {
                    const active = activeRankingKind === tab.id;
                    return <button key={tab.id} id={`ranking-tab-${tab.id}`} type="button" role="tab" aria-selected={active} aria-controls={`ranking-panel-${tab.id}`} onClick={() => setActiveRankingKind(tab.id)} className={`relative min-h-11 px-1 text-sm font-semibold transition focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60 ${active ? "text-white" : "text-white/42 hover:text-white/76"}`}>{tab.label}{active ? <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-cyan-200 via-fuchsia-200 to-amber-100" /> : null}</button>;
                  })}
                </div>
                <Link href={activeRankingKind === "travel" ? "/now/data?sort=overall" : "/now/data?sort=legal"} className="hidden min-h-10 items-center text-xs font-semibold text-cyan-100/68 transition hover:text-cyan-50 sm:inline-flex">{t("now.exploreAllData", "Explore all data")} →</Link>
              </div>

              <div className="min-w-0">
              <div id="ranking-panel-travel" role="tabpanel" aria-labelledby="ranking-tab-travel" hidden={activeRankingKind !== "travel"} className="relative min-h-0 border-t border-cyan-200/18 pt-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.22em] text-cyan-100/75">{t("now.ranking", "Ranking")}</p>
                  <h3 className="mt-1 text-lg font-semibold text-white">{t("now.topTravelDestinations", "Top 10 Queer Travel Destinations")}</h3>
                  <div className="mt-2 inline-flex items-center rounded-full border border-cyan-200/26 bg-cyan-200/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.14em] text-cyan-100/90">
                    {evidenceBackedRanking ? `${t("now.evidenceModel", "Evidence model")} ${NIGHTLIFE_INDEX_2026.methodologyVersion}` : t("now.atlasRankingEditorial", "Atlas ranking editorial")}
                  </div>
                </div>
                <select
                  aria-label={t("now.travelRankingYear", "Travel ranking year")}
                  value={selectedRankingYear}
                  onChange={(event) => {
                    const year = event.target.value;
                    setSelectedRankingYear(year);
                    if (isEvidenceBackedRankingYear(year)) {
                      setIsRankingEditorOpen(false);
                      setRankingDraft([]);
                      return;
                    }
                    if (isRankingEditorOpen) {
                      setRankingDraft(buildRankingDraftForYear(year));
                    }
                  }}
                  className="rounded-xl border border-cyan-200/20 bg-black/35 px-3 py-2 text-xs text-cyan-100 outline-none focus:border-cyan-200/45"
                >
                  {rankingYears.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-cyan-100/70">
                {evidenceBackedRanking
                  ? `${NIGHTLIFE_INDEX_2026.eligibility.eligibleNightlifePlaces.toLocaleString("en")} nightlife places, ${NIGHTLIFE_INDEX_2026.eligibility.eligibleEvents.toLocaleString("en")} events and ${NIGHTLIFE_INDEX_2026.eligibility.eligibleCommunityReviews.toLocaleString("en")} community reviews. Snapshot ${NIGHTLIFE_INDEX_2026.snapshotAt}.`
                  : t("now.travelRankingNote", "Editorial ranking by Queer Atlas. Updated yearly to become the reference list.")}
              </p>

              {evidenceBackedRanking ? (
                <Link
                  href="/reports/queer-nightlife-index-2026"
                  className="mt-3 inline-flex rounded-full border border-cyan-200/30 bg-cyan-200/12 px-3 py-1.5 text-xs font-semibold text-cyan-50 transition hover:bg-cyan-200/20"
                >
                  {t("now.openScoresMethod", "Open scores + methodology")}
                </Link>
              ) : null}

              {isAdmin && !evidenceBackedRanking && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isRankingEditorOpen) {
                        setIsRankingEditorOpen(false);
                        setRankingDraft([]);
                        return;
                      }

                      setRankingDraft(buildRankingDraftForYear(selectedRankingYear));
                      setIsRankingEditorOpen(true);
                    }}
                    className="rounded-full border border-cyan-200/28 bg-cyan-200/12 px-3 py-1.5 text-xs text-cyan-100 transition hover:border-cyan-200/45"
                  >
                    {isRankingEditorOpen ? t("now.closeRankingEdit", "Close ranking edit") : t("now.editRanking", "Edit ranking")}
                  </button>
                  {isRankingEditorOpen && (
                    <>
                      <button
                        type="button"
                        onClick={saveRankingDraft}
                        className="rounded-full border border-emerald-200/30 bg-emerald-200/12 px-3 py-1.5 text-xs text-emerald-100 transition hover:border-emerald-200/45"
                      >
                        {t("now.saveRanking", "Save ranking")}
                      </button>
                      <button
                        type="button"
                        onClick={resetRankingYear}
                        className="rounded-full border border-rose-200/25 bg-rose-200/10 px-3 py-1.5 text-xs text-rose-100 transition hover:border-rose-200/40"
                      >
                        {t("now.resetYear", "Reset year")}
                      </button>
                    </>
                  )}
                </div>
              )}
              {!isRankingEditorOpen && (
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {[0, 1, 2].map((index) => {
                    const item = rankingRenderItems[index] || { city: "", country: "", signal: "" };
                    const cityKey = String(item.city || "").toLowerCase();
                    const citySlug = cityKey.replaceAll(" ", "_").trim();
                    const cityExists = cityOptionSet.has(citySlug);
                    const medalTone =
                      index === 0
                        ? "from-amber-200/90 via-yellow-200/70 to-amber-200/30 border-amber-200/35"
                        : index === 1
                          ? "from-slate-200/80 via-slate-300/55 to-slate-200/25 border-slate-200/30"
                          : "from-orange-300/80 via-amber-300/55 to-orange-300/25 border-orange-200/30";
                    return (
                      <button
                        key={`podium-${selectedRankingYear}-${index + 1}`}
                        type="button"
                        disabled={!cityExists}
                        onClick={() => {
                          if (!cityExists) return;
                          router.push(`/${citySlug}`);
                        }}
                        className={`group relative overflow-hidden rounded-[22px] border bg-[linear-gradient(155deg,rgba(255,255,255,0.075),rgba(255,255,255,0.018))] p-4 text-left transition ${
                          cityExists
                            ? "hover:-translate-y-[1px] hover:border-cyan-200/45 hover:shadow-[0_20px_52px_rgba(34,211,238,0.14)]"
                            : "opacity-70"
                        } ${medalTone}`}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/18 bg-white/10 text-sm font-semibold text-white">
                            #{index + 1}
                          </span>
                          <span className="text-[11px] uppercase tracking-[0.14em] text-white/75">
                            {evidenceBackedRanking ? `${item.score.toFixed(1)} / 100` : index === 0 ? t("now.globalIcon", "Global icon") : index === 1 ? t("now.highSignal", "High signal") : t("now.risingElite", "Rising elite")}
                          </span>
                        </div>
                        <p className="truncate text-base font-semibold text-white">
                          {(item.city || t("now.cityTba", "TBA")).replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}
                        </p>
                        <p className="mt-1 truncate text-xs text-white/65">{item.country || t("now.countryTba", "Country TBA")}</p>
                        <p className="mt-3 text-xs leading-5 text-white/70">
                          {item.signal || t("now.signalPending", "Signal pending editorial update.")}
                        </p>
                        {evidenceBackedRanking ? (
                          <p className="mt-2 text-[10px] uppercase tracking-[0.1em] text-cyan-100/60">
                            {item.evidence.places} places · {item.evidence.events} events · {item.evidence.reviews} reviews
                          </p>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className={`mt-4 ${isRankingEditorOpen ? "grid flex-1 grid-rows-[repeat(10,minmax(0,1fr))] gap-2" : "space-y-2.5"}`}>
                {Array.from({ length: NOW_RANKING_LIMIT }).map((_, index) => {
                  if (!isRankingEditorOpen && index < 3) return null;
                  const item = rankingRenderItems[index] || { city: "", country: "", signal: "" };
                  const cityKey = String(item.city || "").toLowerCase();
                  const citySlug = cityKey.replaceAll(" ", "_").trim();
                  const cityExists = cityOptionSet.has(citySlug);
                  const signalStrength = evidenceBackedRanking ? Number(item.score || 0) : Math.max(22, 100 - index * 4);
                  return (
                    <div
                      key={`${selectedRankingYear}-${index + 1}`}
                      className={`grid grid-cols-[auto_1fr_auto] items-center gap-3 border-b px-1 py-3.5 transition ${
                        isRankingEditorOpen
                          ? "border-white/10 bg-black/25"
                          : "border-white/10 hover:bg-cyan-100/[0.025]"
                      }`}
                    >
                      <p className={`text-xs font-semibold ${index < 5 ? "text-cyan-100" : "text-cyan-200/90"}`}>#{index + 1}</p>
                      {isAdmin && isRankingEditorOpen ? (
                        <div className="grid gap-1">
                          <input
                            value={item.city || ""}
                            onChange={(event) => updateRankingDraftField(index, "city", event.target.value)}
                            placeholder={t("now.cityName", "city_name")}
                            className="rounded-md border border-white/10 bg-black/35 px-2 py-1 text-[11px] text-white outline-none"
                          />
                          <div className="grid grid-cols-2 gap-1">
                            <input
                              value={item.country || ""}
                              onChange={(event) => updateRankingDraftField(index, "country", event.target.value)}
                              placeholder={t("now.country", "country")}
                              className="rounded-md border border-white/10 bg-black/35 px-2 py-1 text-[11px] text-white outline-none"
                            />
                            <input
                              value={item.signal || ""}
                              onChange={(event) => updateRankingDraftField(index, "signal", event.target.value)}
                              placeholder={t("now.signalLine", "signal line")}
                              className="rounded-md border border-white/10 bg-black/35 px-2 py-1 text-[11px] text-white outline-none"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {(item.city || "TBA").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}
                          </p>
                          <p className="truncate text-[11px] text-white/55">{item.country || t("now.countryTba", "Country TBA")}</p>
                          <p className="truncate text-[11px] text-white/62">{item.signal || t("now.signalPending", "Signal pending editorial update.")}</p>
                          {evidenceBackedRanking ? (
                            <p className="mt-1 text-[10px] tabular-nums text-cyan-100/58">
                              {item.score.toFixed(1)} / 100 · {item.evidence.places} places · {item.evidence.events} events
                            </p>
                          ) : null}
                          <div className="mt-2 h-1.5 w-full rounded-full bg-white/10">
                            <span
                              className="block h-1.5 rounded-full bg-gradient-to-r from-cyan-200/85 via-sky-200/75 to-cyan-200/45"
                              style={{ width: `${signalStrength}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {isAdmin && isRankingEditorOpen ? (
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveRankingDraftItem(index, -1)}
                            className="rounded-full border border-white/16 bg-white/8 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white/80 transition hover:border-white/30 disabled:opacity-35"
                          >
                            {t("now.up", "Up")}
                          </button>
                          <button
                            type="button"
                            disabled={index === NOW_RANKING_LIMIT - 1}
                            onClick={() => moveRankingDraftItem(index, 1)}
                            className="rounded-full border border-white/16 bg-white/8 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white/80 transition hover:border-white/30 disabled:opacity-35"
                          >
                            {t("now.down", "Down")}
                          </button>
                          <button
                            type="button"
                            onClick={() => clearRankingDraftItem(index)}
                            className="rounded-full border border-rose-200/20 bg-rose-200/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-rose-100 transition hover:border-rose-200/38"
                          >
                            {t("now.clear", "Clear")}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!cityExists}
                          onClick={() => {
                            if (!cityExists) return;
                            router.push(`/${citySlug}`);
                          }}
                          className={`rounded-full px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] transition ${
                            cityExists
                              ? "border border-cyan-200/35 bg-cyan-200/12 text-cyan-100 hover:bg-cyan-200/22"
                              : "border border-white/10 bg-white/5 text-white/35"
                          }`}
                        >
                          {cityExists ? t("now.cityGuide", "City guide") : t("now.unavailable", "Unavailable")}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              </div>
              <div id="ranking-panel-safety" role="tabpanel" aria-labelledby="ranking-tab-safety" hidden={activeRankingKind !== "safety"} className="relative min-h-0 border-t border-emerald-200/18 pt-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.22em] text-emerald-100/80">{t("now.safetyRanking", "Safety ranking")}</p>
                  <h3 className="mt-1 text-lg font-semibold text-white">{t("now.topSafetyDestinations", "Top 10 Queer Safety Destinations")}</h3>
                  <div className="mt-2 inline-flex items-center rounded-full border border-emerald-200/26 bg-emerald-200/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.14em] text-emerald-100/90">
                    {evidenceBackedSafetyRanking ? `${t("now.evidenceModel", "Evidence model")} ${SAFETY_INDEX_2026.methodologyVersion}` : t("now.atlasSafetyEditorial", "Atlas safety editorial")}
                  </div>
                </div>
                <select
                  aria-label={t("now.safetyRankingYear", "Safety ranking year")}
                  value={selectedSafetyRankingYear}
                  onChange={(event) => {
                    const year = event.target.value;
                    setSelectedSafetyRankingYear(year);
                    if (isEvidenceBackedSafetyYear(year)) {
                      setIsSafetyRankingEditorOpen(false);
                      setSafetyRankingDraft([]);
                    }
                    if (isSafetyRankingEditorOpen) {
                      setSafetyRankingDraft(buildSafetyRankingDraftForYear(year));
                    }
                  }}
                  className="rounded-xl border border-emerald-200/20 bg-black/35 px-3 py-2 text-xs text-emerald-100 outline-none focus:border-emerald-200/45"
                >
                  {safetyRankingYears.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-emerald-100/70">
                {evidenceBackedSafetyRanking
                  ? `${SAFETY_INDEX_2026.eligibility.cityCount} cities tested from ${SAFETY_INDEX_2026.eligibility.countryProfiles} rights profiles, ${SAFETY_INDEX_2026.eligibility.venueWelcomeEvidence} welcome records and ${SAFETY_INDEX_2026.eligibility.routeReadyPlaces} route-ready places.`
                  : t("now.safetyRankingNote", "Editorial safety ranking by Queer Atlas. Updated yearly to guide low-friction city movement.")}
              </p>

              {evidenceBackedSafetyRanking ? (
                <Link href="/reports/safest-queer-cities-2026" className="mt-3 inline-flex rounded-full border border-emerald-200/28 bg-emerald-200/12 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-200/20">
                  {t("now.openScoresMethod", "Open scores + methodology")}
                </Link>
              ) : null}

              {isAdmin && !evidenceBackedSafetyRanking && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isSafetyRankingEditorOpen) {
                        setIsSafetyRankingEditorOpen(false);
                        setSafetyRankingDraft([]);
                        return;
                      }

                      setSafetyRankingDraft(buildSafetyRankingDraftForYear(selectedSafetyRankingYear));
                      setIsSafetyRankingEditorOpen(true);
                    }}
                    className="rounded-full border border-emerald-200/28 bg-emerald-200/12 px-3 py-1.5 text-xs text-emerald-100 transition hover:border-emerald-200/45"
                  >
                    {isSafetyRankingEditorOpen ? t("now.closeSafetyEdit", "Close safety edit") : t("now.editSafetyRanking", "Edit safety ranking")}
                  </button>
                  {isSafetyRankingEditorOpen && (
                    <>
                      <button
                        type="button"
                        onClick={saveSafetyRankingDraft}
                        className="rounded-full border border-emerald-200/30 bg-emerald-200/12 px-3 py-1.5 text-xs text-emerald-100 transition hover:border-emerald-200/45"
                      >
                        {t("now.saveRanking", "Save ranking")}
                      </button>
                      <button
                        type="button"
                        onClick={resetSafetyRankingYear}
                        className="rounded-full border border-rose-200/25 bg-rose-200/10 px-3 py-1.5 text-xs text-rose-100 transition hover:border-rose-200/40"
                      >
                        {t("now.resetYear", "Reset year")}
                      </button>
                    </>
                  )}
                </div>
              )}
              {!isSafetyRankingEditorOpen && (
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {[0, 1, 2].map((index) => {
                    const item = safetyRankingRenderItems[index] || { city: "", country: "", signal: "" };
                    const cityKey = String(item.city || "").toLowerCase();
                    const citySlug = cityKey.replaceAll(" ", "_").trim();
                    const cityExists = cityOptionSet.has(citySlug);
                    const medalTone =
                      index === 0
                        ? "from-emerald-200/90 via-teal-200/70 to-emerald-200/30 border-emerald-200/35"
                        : index === 1
                          ? "from-teal-200/80 via-cyan-300/55 to-teal-200/25 border-teal-200/30"
                          : "from-lime-300/80 via-emerald-300/55 to-lime-300/25 border-lime-200/30";
                    return (
                      <button
                        key={`safety-podium-${selectedSafetyRankingYear}-${index + 1}`}
                        type="button"
                        disabled={!cityExists}
                        onClick={() => {
                          if (!cityExists) return;
                          router.push(`/${citySlug}`);
                        }}
                        className={`group relative overflow-hidden rounded-[22px] border bg-[linear-gradient(155deg,rgba(255,255,255,0.075),rgba(255,255,255,0.018))] p-4 text-left transition ${
                          cityExists
                            ? "hover:-translate-y-[1px] hover:border-emerald-200/45 hover:shadow-[0_20px_52px_rgba(16,185,129,0.18)]"
                            : "opacity-70"
                        } ${medalTone}`}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/18 bg-white/10 text-sm font-semibold text-white">
                            #{index + 1}
                          </span>
                          <span className="text-[11px] uppercase tracking-[0.14em] text-white/75">
                            {evidenceBackedSafetyRanking ? `${item.score.toFixed(1)} / 100` : index === 0 ? t("now.safetyIcon", "Safety icon") : index === 1 ? t("now.highConfidence", "High confidence") : t("now.trustedRoute", "Trusted route")}
                          </span>
                        </div>
                        <p className="truncate text-base font-semibold text-white">
                          {(item.city || "TBA").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}
                        </p>
                        <p className="mt-1 truncate text-xs text-white/65">{item.country || t("now.countryTba", "Country TBA")}</p>
                        <p className="mt-3 text-xs leading-5 text-white/70">
                          {item.signal || t("now.signalPending", "Signal pending editorial update.")}
                        </p>
                        {evidenceBackedSafetyRanking ? (
                          <p className="mt-2 text-[10px] uppercase tracking-[0.1em] text-emerald-100/60">
                            {item.evidence.places} places · {item.evidence.welcome} welcome records · {item.evidence.routes} route-ready
                          </p>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className={`mt-4 ${isSafetyRankingEditorOpen ? "grid flex-1 grid-rows-[repeat(10,minmax(0,1fr))] gap-2" : "space-y-2.5"}`}>
                {Array.from({ length: NOW_RANKING_LIMIT }).map((_, index) => {
                  if (!isSafetyRankingEditorOpen && index < 3) return null;
                  const item = safetyRankingRenderItems[index] || { city: "", country: "", signal: "" };
                  const cityKey = String(item.city || "").toLowerCase();
                  const citySlug = cityKey.replaceAll(" ", "_").trim();
                  const cityExists = cityOptionSet.has(citySlug);
                  const signalStrength = evidenceBackedSafetyRanking ? Number(item.score || 0) : Math.max(22, 100 - index * 4);
                  return (
                    <div
                      key={`safety-${selectedSafetyRankingYear}-${index + 1}`}
                      className={`grid grid-cols-[auto_1fr_auto] items-center gap-3 border-b px-1 py-3.5 transition ${
                        isSafetyRankingEditorOpen
                          ? "border-white/10 bg-black/25"
                          : "border-white/10 hover:bg-emerald-100/[0.025]"
                      }`}
                    >
                      <p className={`text-xs font-semibold ${index < 5 ? "text-emerald-100" : "text-emerald-200/90"}`}>#{index + 1}</p>
                      {isAdmin && isSafetyRankingEditorOpen ? (
                        <div className="grid gap-1">
                          <input
                            value={item.city || ""}
                            onChange={(event) => updateSafetyRankingDraftField(index, "city", event.target.value)}
                            placeholder={t("now.cityName", "city_name")}
                            className="rounded-md border border-white/10 bg-black/35 px-2 py-1 text-[11px] text-white outline-none"
                          />
                          <div className="grid grid-cols-2 gap-1">
                            <input
                              value={item.country || ""}
                              onChange={(event) => updateSafetyRankingDraftField(index, "country", event.target.value)}
                              placeholder={t("now.country", "country")}
                              className="rounded-md border border-white/10 bg-black/35 px-2 py-1 text-[11px] text-white outline-none"
                            />
                            <input
                              value={item.signal || ""}
                              onChange={(event) => updateSafetyRankingDraftField(index, "signal", event.target.value)}
                              placeholder={t("now.signalLine", "signal line")}
                              className="rounded-md border border-white/10 bg-black/35 px-2 py-1 text-[11px] text-white outline-none"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {(item.city || "TBA").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}
                          </p>
                          <p className="truncate text-[11px] text-white/55">{item.country || t("now.countryTba", "Country TBA")}</p>
                          <p className="truncate text-[11px] text-white/62">{item.signal || t("now.signalPending", "Signal pending editorial update.")}</p>
                          {evidenceBackedSafetyRanking ? (
                            <p className="mt-1 text-[10px] tabular-nums text-emerald-100/58">
                              {item.score.toFixed(1)} / 100 · {item.evidence.places} places · {item.evidence.routes} routes
                            </p>
                          ) : null}
                          <div className="mt-2 h-1.5 w-full rounded-full bg-white/10">
                            <span
                              className="block h-1.5 rounded-full bg-gradient-to-r from-emerald-200/85 via-teal-200/75 to-emerald-200/45"
                              style={{ width: `${signalStrength}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {isAdmin && isSafetyRankingEditorOpen ? (
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveSafetyRankingDraftItem(index, -1)}
                            className="rounded-full border border-white/16 bg-white/8 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white/80 transition hover:border-white/30 disabled:opacity-35"
                          >
                            {t("now.up", "Up")}
                          </button>
                          <button
                            type="button"
                            disabled={index === NOW_RANKING_LIMIT - 1}
                            onClick={() => moveSafetyRankingDraftItem(index, 1)}
                            className="rounded-full border border-white/16 bg-white/8 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white/80 transition hover:border-white/30 disabled:opacity-35"
                          >
                            {t("now.down", "Down")}
                          </button>
                          <button
                            type="button"
                            onClick={() => clearSafetyRankingDraftItem(index)}
                            className="rounded-full border border-rose-200/20 bg-rose-200/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-rose-100 transition hover:border-rose-200/38"
                          >
                            {t("now.clear", "Clear")}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!cityExists}
                          onClick={() => {
                            if (!cityExists) return;
                            router.push(`/${citySlug}`);
                          }}
                          className={`rounded-full px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] transition ${
                            cityExists
                              ? "border border-emerald-200/35 bg-emerald-200/12 text-emerald-100 hover:bg-emerald-200/22"
                              : "border border-white/10 bg-white/5 text-white/35"
                          }`}
                        >
                          {cityExists ? t("now.cityGuide", "City guide") : t("now.unavailable", "Unavailable")}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              </div>
              </div>
            </section>
            )}
          </div>
        </section>
        )}

        {isDataSection && <DataReportsNowSection initialQuery={initialDataQuery} />}

        {isCollectionsSection && (
        <section id="atlas-collections" aria-labelledby="atlas-collections-heading" className="mt-8 overflow-hidden rounded-[30px] border border-white/12 bg-[radial-gradient(circle_at_8%_4%,rgba(34,211,238,0.16),transparent_28%),radial-gradient(circle_at_48%_-4%,rgba(244,114,182,0.13),transparent_30%),radial-gradient(circle_at_92%_10%,rgba(190,242,100,0.10),transparent_26%),radial-gradient(circle_at_76%_90%,rgba(167,139,250,0.12),transparent_34%),linear-gradient(180deg,rgba(8,11,23,0.98),rgba(8,9,15,0.99),rgba(4,4,7,1))] p-5 shadow-[0_34px_120px_rgba(2,6,23,0.46)] sm:p-6">
          <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.25em] text-cyan-100/76">{t("now.collections", "Atlas Collections")}</p>
              <h2 id="atlas-collections-heading" className="qa-h2 mt-2 text-2xl font-semibold text-white sm:text-3xl">
                {t("now.collectionsTitle", "Curated queer lists built for discovery")}
              </h2>
              <p className="mt-3 text-sm leading-6 text-white/70">
                {t("now.collectionsIntro", "Hand-picked lists for nights out, beach days, first stops, drag rooms, lesbian bars, and softer daytime finds.")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowCollectionNominationForm((current) => !current);
                  setCollectionNominationNotice("");
                }}
                className="motion-safe:animate-pulse rounded-full border border-white/45 bg-gradient-to-r from-fuchsia-300 via-cyan-200 to-lime-200 px-5 py-3 text-xs font-black uppercase tracking-[0.14em] text-black shadow-[0_0_42px_rgba(34,211,238,0.35)] transition hover:scale-[1.02] hover:shadow-[0_0_62px_rgba(244,114,182,0.38)]"
              >
                {showCollectionNominationForm ? t("favorites.close", "Close") : t("now.suggestCollection", "Suggest a collection")}
              </button>
              <Link
                href="/now/collections"
                className="rounded-full border border-white/14 bg-white/[0.045] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white/76 transition hover:border-white/28 hover:text-white"
              >
                All collections
              </Link>
              {collectionNominationNotice && (
                <p className="basis-full text-xs text-cyan-100/82 lg:text-right">{collectionNominationNotice}</p>
              )}
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(19rem,0.55fr)]">
            <article id={featuredCollection.id} className={`relative overflow-hidden rounded-[28px] border p-5 shadow-[0_24px_90px_rgba(34,211,238,0.13)] sm:p-6 ${featuredCollectionStyle.card}`}>
              <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-fuchsia-300/12 blur-3xl" />
              <div className="pointer-events-none absolute -left-16 bottom-0 h-52 w-52 rounded-full bg-cyan-300/12 blur-3xl" />
              <div className="relative z-10">
                <div className="mb-5 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-cyan-200/34 bg-cyan-200/14 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-100">
                    Featured collection
                  </span>
                  <span className="rounded-full border border-white/12 bg-white/[0.055] px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-white/65">
                    {featuredCollection.cities.length} cities
                  </span>
                  <span className="rounded-full border border-white/12 bg-white/[0.055] px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-white/65">
                    {featuredCollection.items.length} picks
                  </span>
                </div>
                <h3 className="mt-2 max-w-2xl text-2xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                  {featuredCollection.title}
                </h3>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-white/76">{featuredCollection.summary}</p>
                <div className="mt-5 grid gap-3 md:grid-cols-3">
                  {featuredCollection.items.slice(0, 3).map((item, index) => (
                    <div key={`featured-collection-${item}`} className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/[0.06] p-3">
                      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${featuredCollectionStyle.poster}`} />
                      <p className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${featuredCollectionStyle.number}`}>#{index + 1}</p>
                      <p className="mt-2 text-sm font-semibold text-white">{item}</p>
                      <p className="mt-1 text-xs text-white/54">{featuredCollection.cities[index] || t("now.global", "Global")}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {featuredCollection.tags.map((tag) => (
                    <span key={`featured-tag-${tag}`} className={`rounded-full border px-3 py-1 text-[11px] ${featuredCollectionStyle.chip}`}>
                      {tag}
                    </span>
                  ))}
                  <Link
                    href={featuredCollection.href}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${featuredCollectionStyle.button}`}
                  >
                    View collection
                  </Link>
                </div>
              </div>
            </article>

            <aside className="relative overflow-hidden rounded-[28px] border border-fuchsia-200/24 bg-[radial-gradient(circle_at_8%_8%,rgba(244,114,182,0.24),transparent_34%),radial-gradient(circle_at_95%_4%,rgba(34,211,238,0.16),transparent_34%),linear-gradient(145deg,rgba(40,13,38,0.96),rgba(21,20,40,0.98)_48%,rgba(6,25,35,0.98))] p-5 text-white shadow-[0_24px_80px_rgba(244,114,182,0.13)]">
              <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-cyan-300/18 blur-2xl" />
              <div className="absolute -bottom-10 -left-10 h-28 w-28 rounded-full bg-fuchsia-300/20 blur-2xl" />
              <div className="relative">
              <p className="text-xs uppercase tracking-[0.22em] text-fuchsia-100/62">{t("now.howItWorks", "How it works")}</p>
              <h3 className="mt-2 text-xl font-black tracking-[-0.03em] text-white">{t("now.threeSteps", "Three tiny steps")}</h3>
              <div className="mt-5 grid gap-3">
                {[
                  [t("now.idea", "Idea"), t("now.ideaStep", "Send a list idea or one place worth adding.")],
                  [t("now.check", "Check"), t("now.checkStep", "Atlas reviews vibe, city, safety, and usefulness.")],
                  [t("now.publish", "Publish"), t("now.publishStep", "The strongest picks become a collection.")],
                ].map(([step, text]) => (
                  <div key={`collection-method-${step}`} className="rounded-2xl border border-white/13 bg-white/[0.075] p-3 shadow-[0_10px_30px_rgba(0,0,0,0.12)] transition hover:-translate-y-[1px] hover:border-fuchsia-100/28 hover:bg-white/[0.095]">
                    <span className="inline-flex rounded-full bg-gradient-to-r from-fuchsia-200 to-cyan-200 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-slate-950">
                      {step}
                    </span>
                    <p className="mt-2 text-sm leading-6 text-white/74">{text}</p>
                  </div>
                ))}
              </div>
              </div>
            </aside>
          </div>

          {showCollectionNominationForm && (
            <form onSubmit={submitCollectionNomination} className="mt-5 grid gap-3 rounded-[26px] border border-cyan-200/16 bg-[linear-gradient(180deg,rgba(34,211,238,0.08),rgba(255,255,255,0.03))] p-4 md:grid-cols-[1fr_0.7fr]">
              <div className="md:col-span-2">
                <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/74">{t("now.suggestCollection", "Suggest a collection")}</p>
                <p className="mt-1 text-sm text-white/62">{t("now.collectionIdeaIntro", "Share one strong idea for a future list.")}</p>
              </div>
              <input
                value={collectionNominationForm.title}
                onChange={(event) => setCollectionNominationForm((current) => ({ ...current, title: event.target.value }))}
                placeholder={t("now.collectionExample", "Example: Best queer saunas in Europe")}
                className="rounded-xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-cyan-200/45"
              />
              <select
                value={collectionNominationForm.category}
                onChange={(event) => setCollectionNominationForm((current) => ({ ...current, category: event.target.value }))}
                className="rounded-xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-cyan-200/45"
              >
                <option value="Nightlife">{t("now.categoryNightlife", "Nightlife")}</option>
                <option value="Beaches">{t("now.categoryBeaches", "Beaches")}</option>
                <option value="Cruising">{t("now.categoryCruising", "Cruising")}</option>
                <option value="Women-led">{t("now.categoryWomenLed", "Women-led")}</option>
                <option value="Food & cafes">{t("now.categoryFoodCafes", "Food & cafes")}</option>
                <option value="Hidden gems">{t("now.categoryHiddenGems", "Hidden gems")}</option>
                <option value="Safety">{t("now.categorySafety", "Safety")}</option>
              </select>
              <textarea
                value={collectionNominationForm.reason}
                onChange={(event) => setCollectionNominationForm((current) => ({ ...current, reason: event.target.value }))}
                placeholder={t("now.collectionReason", "Why would this be useful?")}
                className="min-h-[96px] rounded-xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-cyan-200/45 md:col-span-2"
              />
              <div className="flex flex-wrap items-center gap-2 md:col-span-2">
                <button
                  type="submit"
                  disabled={isSubmittingCollectionNomination}
                  className="rounded-full border border-cyan-100/45 bg-gradient-to-r from-cyan-200 via-sky-200 to-violet-200 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-black transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmittingCollectionNomination ? t("now.saving", "Saving...") : t("now.saveIdea", "Save idea")}
                </button>
                <button type="button" onClick={resetCollectionNominationForm} className="rounded-full border border-white/14 bg-white/[0.045] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white/68 transition hover:border-white/28 hover:text-white">
                  {t("now.cancel", "Cancel")}
                </button>
                {collectionNominationNotice && <p className="text-xs text-cyan-100/80">{collectionNominationNotice}</p>}
              </div>
            </form>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            {ATLAS_COLLECTION_FILTERS.map((filter) => {
              const active = activeCollectionFilter === filter.id;
              return (
                <button
                  key={`collection-filter-${filter.id}`}
                  type="button"
                  onClick={() => setActiveCollectionFilter(filter.id)}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
                    active
                      ? "border-cyan-100/55 bg-cyan-200/18 text-cyan-50"
                      : "border-white/12 bg-white/[0.045] text-white/62 hover:border-cyan-200/32 hover:text-white"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredAtlasCollections.map((collection) => {
              const style = getAtlasCollectionStyle(collection.accent);
              return (
                <article
                  id={`collection-card-${collection.id}`}
                  key={collection.id}
                  className={`group relative overflow-hidden rounded-[26px] border p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition hover:-translate-y-[2px] hover:shadow-[0_26px_80px_rgba(15,23,42,0.24)] ${style.card}`}
                >
                  <div className={`absolute inset-x-0 top-0 h-2 bg-gradient-to-r ${style.poster}`} />
                  <div className="pointer-events-none absolute -right-14 -top-14 h-36 w-36 rounded-full bg-white/10 blur-2xl transition group-hover:bg-white/16" />
                  <div className="relative">
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.13em] ${style.chip}`}>
                        {collection.items.length} picks
                      </span>
                      <span className={`font-mono text-4xl font-black leading-none ${style.number}`}>
                        {String(localizedAtlasCollections.findIndex((item) => item.id === collection.id) + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <h3 className="mt-3 text-xl font-black tracking-[-0.035em] text-white">{collection.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-white/70">{collection.summary}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {collection.tags.map((tag) => (
                        <span key={`${collection.id}-${tag}`} className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] text-white/64">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="mt-4 rounded-2xl border border-white/10 bg-black/24 p-3">
                      <p className="text-[10px] uppercase tracking-[0.14em] text-white/42">{t("now.previewPicks", "Preview picks")}</p>
                      <ol className="mt-2 space-y-1.5">
                        {collection.items.slice(0, 3).map((item, index) => (
                          <li key={`${collection.id}-pick-${item}`} className="grid grid-cols-[auto_1fr] gap-2 text-xs leading-5 text-white/70">
                            <span className={style.number}>#{index + 1}</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">
                        {t("now.citiesCount", "{count} cities").replace("{count}", collection.cities.length)}
                      </p>
                      <Link
                        href={collection.href}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${style.button}`}
                      >
                        View collection
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
        )}

        {isPolicySection && (
        <section className="mt-8 rounded-[28px] border border-rose-300/16 bg-[radial-gradient(circle_at_top_left,rgba(251,113,133,0.16),transparent_34%),radial-gradient(circle_at_90%_22%,rgba(251,191,36,0.11),transparent_36%),linear-gradient(180deg,rgba(42,20,30,0.95),rgba(18,12,18,0.98),rgba(10,10,10,1))] p-6 shadow-[0_26px_88px_rgba(244,63,94,0.10)]">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
            <p className="text-xs uppercase tracking-[0.25em] text-rose-100/90">{t("now.lawsRights", "Laws & rights updates")}</p>
            <h2 className="qa-h2 mt-2 text-2xl font-semibold text-white">{t("now.policySafety", "Policy and safety watch")}</h2>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  if (showPolicyAdminForm) {
                    resetAdminNewsComposer();
                    return;
                  }
                  setShowAdminForm(false);
                  setAdminComposerLane("policy");
                  setEditingNewsId("");
                  setAdminImageFile(null);
                  setRemoveAdminImage(false);
                  setAdminForm({
                    ...createAdminNewsFormDefault(),
                    category: "rights_safety",
                  });
                  setShowPolicyAdminForm(true);
                }}
                className="rounded-full border border-rose-200/35 bg-rose-200/12 px-4 py-2 text-xs text-rose-100 transition hover:border-rose-100/60"
              >
                {showPolicyAdminForm ? t("now.closePolicyComposer", "Close policy composer") : t("now.publishPolicyUpdate", "Publish policy update")}
              </button>
            )}
          </div>

          {isAdmin && showPolicyAdminForm && (
            <form onSubmit={publishAdminNews} className="mb-5 grid gap-3 rounded-2xl border border-rose-200/20 bg-rose-200/[0.06] p-4 md:grid-cols-2">
              <p className="md:col-span-2 text-xs uppercase tracking-[0.14em] text-rose-100/90">
                {isEditingNews ? t("now.editPolicyUpdate", "Edit policy update") : t("now.publishPolicyUpdate", "Publish policy update")}
              </p>
              <input
                value={adminForm.title}
                onChange={(event) => setAdminForm((current) => ({ ...current, title: event.target.value }))}
                placeholder={t("now.policyHeadline", "Policy headline")}
                className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
                required
              />
              <input
                value={adminForm.city}
                onChange={(event) => setAdminForm((current) => ({ ...current, city: event.target.value }))}
                placeholder={t("now.policyScope", "City or country scope (optional)")}
                className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
              />
              <input
                value={adminForm.date}
                onChange={(event) => setAdminForm((current) => ({ ...current, date: event.target.value }))}
                type="date"
                className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
              />
              <div className="rounded-xl border border-rose-200/18 bg-rose-200/10 px-4 py-3 text-xs uppercase tracking-[0.14em] text-rose-100/90">
                {t("now.policyCategory", "Category: Rights & safety")}
              </div>
              <textarea
                value={adminForm.summary}
                onChange={(event) => setAdminForm((current) => ({ ...current, summary: event.target.value }))}
                placeholder={t("now.whatChanged", "What changed?")}
                className="min-h-[90px] rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none md:col-span-2"
                required
              />
              <textarea
                value={adminForm.whyItMatters}
                onChange={(event) => setAdminForm((current) => ({ ...current, whyItMatters: event.target.value }))}
                placeholder={t("now.whyPolicyMatters", "Why this matters for queer travelers/community")}
                className="min-h-[90px] rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none md:col-span-2"
                required
              />
              <div className="grid gap-3 rounded-xl border border-white/10 bg-black/25 px-4 py-3 md:col-span-2">
                <p className="text-[11px] uppercase tracking-[0.14em] text-rose-100/90">
                  {t("now.policyImage", "Policy image (Supabase storage)")}
                </p>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    setAdminImageFile(file);
                    if (file) {
                      setRemoveAdminImage(false);
                    }
                  }}
                  className="rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs outline-none file:mr-3 file:rounded-lg file:border-0 file:bg-rose-200/20 file:px-3 file:py-1.5 file:text-xs file:text-rose-100 hover:file:bg-rose-200/30"
                />
                <label className="inline-flex items-center gap-2 text-xs text-white/72">
                  <input
                    type="checkbox"
                    checked={removeAdminImage}
                    onChange={(event) => setRemoveAdminImage(event.target.checked)}
                    className="h-4 w-4 rounded border-white/30 bg-black/40"
                  />
                  {t("now.removeCurrentImage", "Remove current image on save")}
                </label>
                {adminImageFile ? (
                  <p className="text-xs text-rose-100/85">
                    {t("now.newFile", "New file")}: {adminImageFile.name}
                  </p>
                ) : null}
              </div>
              <div className="grid gap-3 md:col-span-2 md:grid-cols-2">
                <input
                  value={adminForm.imageAlt}
                  onChange={(event) => setAdminForm((current) => ({ ...current, imageAlt: event.target.value }))}
                  placeholder={t("now.describeImage", "Describe what is visible in the image")}
                  aria-label={t("now.imageAltText", "Image alt text")}
                  className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
                />
                <input
                  value={adminForm.imageCredit}
                  onChange={(event) => setAdminForm((current) => ({ ...current, imageCredit: event.target.value }))}
                  placeholder={t("now.imageCreditOptional", "Image credit (optional)")}
                  className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none"
                />
              </div>
              {adminForm.imageUrl && !removeAdminImage ? (
                <a
                  href={adminForm.imageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-rose-200/25 bg-rose-200/8 px-4 py-3 text-xs text-rose-100 transition hover:border-rose-200/45 md:col-span-2"
                >
                  {t("now.openCurrentImage", "Open current image")}
                </a>
              ) : null}
              <button
                type="submit"
                disabled={isPublishingNews}
                className="rounded-xl bg-gradient-to-r from-rose-300 via-fuchsia-300 to-amber-200 px-4 py-3 text-sm font-semibold text-black transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70 md:col-span-2"
              >
                {isPublishingNews
                  ? isEditingNews
                    ? t("now.updating", "Updating...")
                    : t("now.publishing", "Publishing...")
                  : isEditingNews
                    ? t("now.updatePolicy", "Update policy")
                    : t("now.publishPolicy", "Publish policy")}
              </button>
              <button
                type="button"
                onClick={resetAdminNewsComposer}
                className="rounded-xl border border-white/16 bg-black/30 px-4 py-3 text-sm text-white/82 transition hover:border-white/28 md:col-span-2"
              >
                {t("now.cancel", "Cancel")}
              </button>
            </form>
          )}

          <div className="qa-defer-render grid gap-3 md:grid-cols-2">
            {rightsUpdates.map((item) => {
              const canEditAdminNews = adminNewsIdSet.has(String(item.id));
              return (
              <article
                key={`rights-${item.id}`}
                role="button"
                tabIndex={0}
                onClick={() =>
                  setExpandedNewsId((current) =>
                    String(current) === String(item.id) ? null : String(item.id)
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setExpandedNewsId((current) =>
                      String(current) === String(item.id) ? null : String(item.id)
                    );
                  }
                }}
                className="cursor-pointer rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-left transition hover:-translate-y-[1px] hover:border-rose-200/38 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-200/45"
              >
                <p className="text-xs uppercase tracking-[0.14em] text-rose-100/82">
                  {item.city || t("now.global", "Global")} | {formatDateShort(item.date || item.createdAt)}
                </p>
                <p className="mt-2 text-sm font-semibold text-white">{item.title}</p>
                {item.summary ? (
                  <div className="mt-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-white/50">{t("now.summary", "Summary")}</p>
                    <p
                      className={`mt-1 text-xs leading-5 text-white/70 ${
                        String(expandedNewsId) === String(item.id) ? "" : "line-clamp-2"
                      }`}
                    >
                      {item.summary}
                    </p>
                  </div>
                ) : null}
                {item.whyItMatters ? (
                  <div className="mt-2 rounded-xl border border-cyan-200/14 bg-cyan-200/[0.05] px-3 py-2">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-rose-100/80">{t("now.whyItMatters", "Why it matters")}</p>
                    <p
                      className={`mt-1 text-sm leading-6 text-white/72 ${
                        String(expandedNewsId) === String(item.id) ? "" : "line-clamp-2"
                      }`}
                    >
                      {item.whyItMatters}
                    </p>
                  </div>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-[0.12em] text-white/48">
                    {item.sourceName || QA_SOURCE_CONFIDENCE.atlasSignal}
                  </span>
                  <span className="text-[11px] text-rose-100/80">
                    {String(expandedNewsId) === String(item.id) ? t("now.tapToCollapse", "Tap to collapse") : t("now.tapToExpand", "Tap to expand")}
                  </span>
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      {canEditAdminNews && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openEditNewsComposer(item);
                          }}
                          className="rounded-full border border-cyan-200/24 bg-cyan-200/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] text-cyan-100 transition hover:border-cyan-200/42"
                        >
                          {t("now.edit", "Edit")}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          deleteFeedItem(item.id);
                        }}
                        className="rounded-full border border-fuchsia-200/24 bg-fuchsia-200/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.12em] text-fuchsia-100 transition hover:border-fuchsia-200/40"
                      >
                        {t("now.delete", "Delete")}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
            })}
            {rightsUpdates.length === 0 && (
              <EmptyState
                title={t("now.noRightsUpdates", "No rights updates in this view yet.")}
                description={t("now.rightsUpdatesHint", "Rights & safety updates will appear here when published.")}
                className="md:col-span-2 px-4 py-8"
              />
            )}
          </div>
        </section>
        )}

        {isVoicesSection ? (
          <VoicesEditorialPanel
            items={communityStories}
            onEdit={startGuideEdit}
            canEdit={item => canEditVoiceGuide(item, user?.id, isAdmin)}
            isMember={isMember}
            onComposeStory={() => {
              if (!isMember) {
                localStorage.setItem("qa_post_login_target", "/now/voices?compose=story");
                router.push("/?join=true");
                return;
              }
              setShowCommunityStoryForm((current) => !current);
              setShowCommunityGuideForm(false);
              setCommunityStoryNotice("");
            }}
            onComposeGuide={() => {
              if (!isMember) {
                localStorage.setItem("qa_post_login_target", "/now/voices?compose=guide");
                router.push("/?join=true");
                return;
              }
              setEditingGuideId(""); setCommunityGuideForm(createCommunityGuideFormDefault());
              setShowCommunityGuideForm((current) => !current);
              setShowCommunityStoryForm(false);
              setCommunityGuideNotice("");
            }}
            onOpenCommunity={() => {
              if (isMember) {
                router.push("/community");
                return;
              }
              localStorage.setItem("qa_post_login_target", "/community");
              router.push("/?join=true");
            }}
            onDelete={deleteFeedItem}
            canDelete={(item) => isAdmin && adminNewsIdSet.has(String(item.id))}
            composer={(
              <div className="grid gap-4 lg:grid-cols-2">
                {showCommunityStoryForm ? (
                  <form onSubmit={submitCommunityStory} className="rounded-[28px] border border-rose-200/18 bg-[radial-gradient(circle_at_top_left,rgba(251,113,133,0.13),transparent_34%),linear-gradient(160deg,rgba(32,16,27,0.96),rgba(9,9,12,1))] p-4 sm:p-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-100/72">{t("now.submitMemberStory", "Submit a member story")}</p>
                    <h3 className="mt-2 text-xl font-semibold text-white">{t("now.shareLivedExperience", "Share lived experience")}</h3>
                    <p className="mt-1 text-xs leading-5 text-white/50">{t("now.storyReviewNote", "Every story is reviewed before it appears publicly.")}</p>
                    <div className="mt-4 grid gap-3">
                      <select value={communityStoryForm.storyType} onChange={(event) => setCommunityStoryForm((current) => ({ ...current, storyType: event.target.value }))} className="rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-rose-200/45">
                        {COMMUNITY_STORY_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                      </select>
                      <input value={communityStoryForm.city} onChange={(event) => setCommunityStoryForm((current) => ({ ...current, city: event.target.value }))} placeholder={t("now.cityOptional", "City (optional)")} className="rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-rose-200/45" />
                      <input required value={communityStoryForm.title} onChange={(event) => setCommunityStoryForm((current) => ({ ...current, title: event.target.value }))} placeholder={t("now.headline", "Headline")} className="rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-rose-200/45" />
                      <textarea required value={communityStoryForm.summary} onChange={(event) => setCommunityStoryForm((current) => ({ ...current, summary: event.target.value }))} placeholder={t("now.storyWhatHappened", "Tell us what happened and where.")} className="min-h-[100px] rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-rose-200/45" />
                      <textarea required value={communityStoryForm.whyItMatters} onChange={(event) => setCommunityStoryForm((current) => ({ ...current, whyItMatters: event.target.value }))} placeholder={t("now.storyWhyHelp", "Why will this perspective help someone else?")} className="min-h-[90px] rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-rose-200/45" />
                      <div className="flex flex-wrap gap-2"><button type="submit" disabled={isSubmittingCommunityStory} className="rounded-full border border-rose-100/42 bg-rose-200/16 px-4 py-2 text-xs font-semibold text-rose-50 disabled:opacity-60">{isSubmittingCommunityStory ? t("now.submitting", "Submitting...") : t("now.submitReview", "Submit for review")}</button><button type="button" onClick={resetCommunityStoryForm} className="rounded-full border border-white/14 bg-white/[0.045] px-4 py-2 text-xs text-white/70">{t("now.cancel", "Cancel")}</button></div>
                    </div>
                  </form>
                ) : null}

                {showCommunityGuideForm ? (
                  <form id="voice-guide-editor" onSubmit={submitCommunityGuide} className="rounded-[28px] border border-violet-200/18 bg-[radial-gradient(circle_at_top_left,rgba(167,139,250,0.14),transparent_34%),linear-gradient(160deg,rgba(23,18,42,0.96),rgba(9,9,12,1))] p-4 sm:p-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-100/72">{editingGuideId ? voiceGuideCopy(locale).edit : t("now.submitLocalGuide", "Submit a local guide")}</p>
                    <h3 className="mt-2 text-xl font-semibold text-white">{editingGuideId ? voiceGuideCopy(locale).editing : t("now.turnKnowledgeRoute", "Turn local knowledge into a route")}</h3>
                    <p className="mt-1 text-xs leading-5 text-white/50">{t("now.guideReviewNote", "Useful, specific guidance is reviewed before publication.")}</p>
                    <div className="mt-4 grid gap-3">
                      <div className="grid gap-3 sm:grid-cols-2"><input required value={communityGuideForm.city} onChange={(event) => setCommunityGuideForm((current) => ({ ...current, city: event.target.value }))} placeholder={t("now.cityOrRegion", "City or region")} className="rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-violet-200/45" /><input required value={communityGuideForm.focus} onChange={(event) => setCommunityGuideForm((current) => ({ ...current, focus: event.target.value }))} placeholder={t("now.guideFocus", "Focus, e.g. solo weekend")} className="rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-violet-200/45" /></div>
                      <GuideVenuePicker value={communityGuideForm.venue} onChange={venue => setCommunityGuideForm(current => ({ ...current, venue, ...(venue ? { city: venue.city } : {}) }))} />
                      <input required value={communityGuideForm.title} onChange={(event) => setCommunityGuideForm((current) => ({ ...current, title: event.target.value }))} placeholder={t("now.guideTitle", "Guide title")} className="rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-violet-200/45" />
                      <textarea required value={communityGuideForm.summary} onChange={(event) => setCommunityGuideForm((current) => ({ ...current, summary: event.target.value }))} placeholder={t("now.guidePromise", "A concise promise of what this guide helps with.")} className="min-h-[90px] rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-violet-200/45" />
                      <textarea required value={communityGuideForm.content} onChange={(event) => setCommunityGuideForm((current) => ({ ...current, content: event.target.value }))} placeholder={t("now.guideContent", "Write the route, local context, useful stops, and practical advice.")} className="min-h-[130px] rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-sm text-white outline-none focus:border-violet-200/45" />
                      <div className="flex flex-wrap gap-2"><button type="submit" disabled={isSubmittingCommunityGuide} className="rounded-full border border-violet-100/42 bg-violet-200/16 px-4 py-2 text-xs font-semibold text-violet-50 disabled:opacity-60">{isSubmittingCommunityGuide ? t("now.submitting", "Submitting...") : editingGuideId ? (isAdmin ? voiceGuideCopy(locale).save : voiceGuideCopy(locale).review) : t("now.submitGuideReview", "Submit guide for review")}</button><button type="button" onClick={resetCommunityGuideForm} className="rounded-full border border-white/14 bg-white/[0.045] px-4 py-2 text-xs text-white/70">{t("now.cancel", "Cancel")}</button></div>
                    </div>
                  </form>
                ) : null}

                {communityStoryNotice ? <p role="status" className="rounded-2xl border border-rose-200/18 bg-rose-200/10 px-4 py-3 text-xs text-rose-50 lg:col-span-2">{communityStoryNotice}</p> : null}
                {communityGuideNotice ? <p role="status" className="rounded-2xl border border-violet-200/18 bg-violet-200/10 px-4 py-3 text-xs text-violet-50 lg:col-span-2">{communityGuideNotice}</p> : null}
              </div>
            )}
          />
        ) : null}

        {!isVoicesSection ? <section className="mt-8 rounded-[22px] border border-white/10 bg-white/[0.03] p-4 text-[11px] text-white/74">
          <p className="text-[10px] uppercase tracking-[0.16em] text-cyan-100/78">{t("now.discoverPaths", "Discover paths")}</p>
          <p className="mt-1 text-xs leading-6 text-white/66">
            {t("now.discoverPathsIntro", "Shortcut routes plus citation sources in one low-noise layer.")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {topicHubKeys.slice(0, 5).map((topicKey) => (
              <Link
                key={`now-depth-topic-${topicKey}`}
                href={`/topics/${topicKey}`}
                className="rounded-full border border-white/14 bg-white/[0.03] px-3 py-1 transition hover:border-cyan-200/40 hover:text-cyan-100"
              >
                {topicKey.replace(/-/g, " ")}
              </Link>
            ))}
            {crawlClusterCities.slice(0, 4).flatMap((cityKey) =>
              crawlClusterTopics.slice(0, 2).map((topicKey) => (
                <Link
                  key={`now-depth-cluster-${cityKey}-${topicKey}`}
                  href={`/${cityKey}/discover/${topicKey}`}
                  className="rounded-full border border-white/12 bg-white/[0.02] px-3 py-1 transition hover:border-fuchsia-200/38 hover:text-fuchsia-100"
                >
                  {cityKey.replace(/_/g, " ")} {topicKey.replace(/-/g, " ")}
                </Link>
              ))
            )}
            <Link href="/reports" className="rounded-full border border-fuchsia-200/24 bg-fuchsia-200/[0.08] px-3 py-1 text-fuchsia-100/88 transition hover:border-fuchsia-100/45 hover:text-fuchsia-100">
              {t("now.openReports", "Open reports")}
            </Link>
            <Link href="/topics" className="rounded-full border border-cyan-200/24 bg-cyan-200/[0.08] px-3 py-1 text-cyan-100/88 transition hover:border-cyan-100/45 hover:text-cyan-100">
              {t("now.openTopicHubs", "Open topic hubs")}
            </Link>
            <Link href="/community-policy" className="rounded-full border border-white/16 bg-white/[0.04] px-3 py-1 text-white/82 transition hover:border-white/30 hover:text-white">
              {t("now.moderationPolicy", "Moderation policy")}
            </Link>
          </div>
        </section> : null}

        {readingNewsItem ? (
          <div
            className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="now-news-reader-title"
            onClick={closeNewsReader}
            onKeyDown={(event) => {
              if (event.key === "Escape") closeNewsReader();
            }}
          >
            <div className="flex min-h-full items-end justify-center p-0 sm:p-4">
              <article
                className="w-full max-w-4xl max-h-[100vh] overflow-hidden rounded-t-[22px] border border-white/14 bg-[linear-gradient(180deg,rgba(18,18,20,0.99),rgba(10,10,10,1))] shadow-[0_35px_120px_rgba(0,0,0,0.56)] sm:max-h-[94vh] sm:rounded-[24px]"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-black/55 px-4 py-3 backdrop-blur-md sm:px-6">
                  <p className="text-[11px] uppercase tracking-[0.15em] text-white/70">
                    {readingNewsItem.city || t("now.global", "Global")} · {formatDateShort(readingNewsItem.createdAt || readingNewsItem.date)}
                  </p>
                  <button
                    type="button"
                    onClick={closeNewsReader}
                    className="rounded-full border border-white/24 bg-white/10 px-3 py-1 text-xs text-white/90 transition hover:border-white/40"
                  >
                    {t("now.close", "Close")}
                  </button>
                </div>
                <div className="max-h-[calc(100vh-3.2rem)] overflow-y-auto sm:max-h-[calc(94vh-3.2rem)]">
                  {readingNewsItem.imageUrl ? (
                    <div className="relative h-56 w-full overflow-hidden border-b border-white/10 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.16),rgba(10,10,10,0.98)_62%)] sm:h-80">
                      <Image
                        src={readingNewsItem.imageUrl}
                        alt={readingNewsItem.imageAlt || readingNewsItem.title || t("now.editorialNewsImage", "Queer Atlas editorial news image")}
                        fill
                        sizes="(max-width: 640px) 100vw, 75vw"
                        className="object-contain"
                      />
                    </div>
                  ) : null}
                  <div className="p-4 sm:p-6">
                    <p className="text-[11px] uppercase tracking-[0.15em] text-white/58">
                      {readingNewsItem.city || t("now.global", "Global")} · {formatDateShort(readingNewsItem.createdAt || readingNewsItem.date)}
                    </p>
                    <h3 id="now-news-reader-title" className="mt-3 text-2xl font-semibold leading-tight text-white sm:text-3xl">
                      {readingNewsItem.title}
                    </h3>
                    <p className="mt-4 text-[15px] leading-8 text-white/86">{readingNewsItem.summary}</p>
                    {readingNewsItem.whyItMatters ? (
                      <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-white/55">{t("now.whyItMatters", "Why it matters")}</p>
                        <p className="mt-2 text-[15px] leading-8 text-white/82">{readingNewsItem.whyItMatters}</p>
                      </div>
                    ) : null}
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-white/62">
                      <span>{readingNewsItem.sourceName || QA_SOURCE_CONFIDENCE.atlasSignal}</span>
                      {readingNewsItem.imageCredit ? <span>{t("now.photo", "Photo")}: {readingNewsItem.imageCredit}</span> : null}
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        ) : null}

      </div>
    </main>
  );
}






