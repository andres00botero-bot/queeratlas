import { supabase } from "./supabase";
import { shouldFallbackFromPlacesWithStats } from "./supabaseErrorGuards";

const PLACES_FALLBACK_SELECT_WITH_LEGACY_ID =
  "id, legacy_seed_id, name, type, city, lat, lng, description, vibe, hours, link, location, venue_intel, vibe_tags, updated_at, seo_indexable, seo_quality_status";
const PLACES_FALLBACK_SELECT_WITH_INTEL =
  "id, name, type, city, lat, lng, description, vibe, hours, link, location, venue_intel, vibe_tags, updated_at, seo_indexable, seo_quality_status";
const PLACES_FALLBACK_SELECT =
  "id, name, type, city, lat, lng, description, vibe, hours, link, location";
const NEWS_TRENDING_SELECT =
  "id, name, type, city, review_count, avg_rating";
const SUPABASE_PAGE_SIZE = 1000;
let skipPlacesWithStatsView = false;

function applyPlacesFilters(query, filters = {}) {
  let nextQuery = query;
  const city = String(filters?.city || "").trim();
  const id = String(filters?.id || "").trim();
  if (city) {
    nextQuery = nextQuery.eq("city", city);
  }
  if (id) {
    nextQuery = nextQuery.eq("id", id);
  }
  return nextQuery;
}

function selectPlaces(client, table, select, options, filters) {
  const selectedQuery = options
    ? client.from(table).select(select, options)
    : client.from(table).select(select);
  return applyPlacesFilters(selectedQuery, filters);
}

function shouldFetchAllPages(options) {
  return !Boolean(options?.head);
}

async function selectPlaceRows(client, table, select, options, filters) {
  if (!shouldFetchAllPages(options)) {
    return selectPlaces(client, table, select, options, filters);
  }

  return fetchAllPages(() => selectPlaces(client, table, select, options, filters));
}

function normalizeRows(data) {
  return Array.isArray(data) ? data : [];
}

async function fetchAllPages(buildQuery) {
  const rows = [];

  for (let from = 0; ; from += SUPABASE_PAGE_SIZE) {
    const to = from + SUPABASE_PAGE_SIZE - 1;
    const response = await buildQuery().range(from, to);
    if (response?.error) {
      return { data: rows, error: response.error, count: response.count ?? null };
    }

    const pageRows = normalizeRows(response?.data);
    rows.push(...pageRows);

    if (pageRows.length < SUPABASE_PAGE_SIZE) {
      return { data: rows, error: null, count: response.count ?? rows.length };
    }
  }
}

function isMissingColumnSelectionError(error) {
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || "").toLowerCase();
  const details = String(error?.details || "").toLowerCase();
  const hint = String(error?.hint || "").toLowerCase();
  const text = `${message} ${details} ${hint}`;
  const referencesPlacesProjection =
    text.includes("places.") ||
    text.includes("places_with_stats") ||
    text.includes("schema cache");
  return (
    (code === "42703" || code === "PGRST204") &&
    referencesPlacesProjection &&
    (text.includes("column") || text.includes("schema cache") || text.includes("could not find"))
  );
}

function toFiniteNumber(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function normalizeReviewCount(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.round(numeric);
}

export async function fetchReviewStatsByPlaceId(client, placeIds = []) {
  const uniquePlaceIds = [...new Set((placeIds || []).map((id) => String(id || "").trim()).filter(Boolean))];
  if (uniquePlaceIds.length === 0) return new Map();

  const stats = new Map();
  for (let i = 0; i < uniquePlaceIds.length; i += SUPABASE_PAGE_SIZE) {
    const chunk = uniquePlaceIds.slice(i, i + SUPABASE_PAGE_SIZE);
    if (typeof client.rpc === "function") {
      const result = await client.rpc("qa_review_stats_v1", { place_ids: chunk });
      if (!result.error) {
        if (!Array.isArray(result.data)) throw new Error("Review statistics unavailable");
        for (const row of result.data) {
          const count = Number(row.review_count), total = Number(row.rating_total);
          if (!Number.isSafeInteger(count) || count < 0 || !Number.isFinite(total)) throw new Error("Invalid review statistics");
          stats.set(String(row.place_id), { count, total });
        }
        continue;
      }
      // Compatibility during rollout only. Timeouts/permission errors must
      // not trigger another expensive read or become a fake zero rating.
      if (!["PGRST202", "42883"].includes(String(result.error.code))) throw result.error;
    }
    for (let from = 0; ; from += SUPABASE_PAGE_SIZE) {
      const { data, error } = await client.from("reviews")
        .select("place_id, rating").in("place_id", chunk)
        .order("id", { ascending: true }).range(from, from + SUPABASE_PAGE_SIZE - 1);
      if (error) throw error;
      if (!Array.isArray(data)) throw new Error("Review statistics unavailable");
      for (const row of data) {
        const placeId = String(row?.place_id || "");
        if (!placeId) continue;
        const rating = Number(row?.rating);
        if (!Number.isFinite(rating) || rating <= 0) continue;
        const current = stats.get(placeId) || { total: 0, count: 0 };
        current.total += rating;
        current.count += 1;
        stats.set(placeId, current);
      }
      if (data.length < SUPABASE_PAGE_SIZE) break;
    }
  }
  return stats;
}

function normalizePlaceStats(rows, statsByPlaceId) {
  return rows.map((row) => {
    const placeId = String(row?.id || "");
    const stats = statsByPlaceId?.get(placeId) || { total: 0, count: 0 };
    const rowReviewCount = normalizeReviewCount(row?.reviewCount ?? row?.review_count);
    const reviewCount = rowReviewCount > 0 ? rowReviewCount : statsByPlaceId ? stats.count : null;

    const rowAvgRatingRaw = toFiniteNumber(row?.avgRating ?? row?.avg_rating);
    const rowAvgRating = rowAvgRatingRaw && rowAvgRatingRaw > 0 ? rowAvgRatingRaw : null;
    const computedAvgRating =
      stats.count > 0 ? Number((stats.total / stats.count).toFixed(1)) : null;
    const avgRating = rowAvgRating ?? computedAvgRating;

    return {
      ...row,
      reviewCount,
      avgRating,
      review_count: reviewCount,
      avg_rating: avgRating,
    };
  });
}

export async function fetchPlacesQueryWithFallback({
  client = supabase,
  select = "*",
  options,
  filters,
  fallbackToPlaces = true,
} = {}) {
  if (skipPlacesWithStatsView) {
    if (!fallbackToPlaces) {
      return { data: [], error: null, count: null, source: "unavailable" };
    }
    let placesRes = await selectPlaceRows(client, "places", select, options, filters);
    if (placesRes?.error && select !== "*" && isMissingColumnSelectionError(placesRes.error)) {
      placesRes = await selectPlaceRows(client, "places", "*", options, filters);
    }
    const rows = normalizeRows(placesRes?.data);
    return {
      data: rows,
      error: placesRes?.error ?? null,
      count: placesRes?.count ?? null,
      source: "places",
    };
  }

  const statsRes = await selectPlaceRows(client, "places_with_stats", select, options, filters);
  const statsError = statsRes?.error ?? null;

  if (!statsError) {
    const rows = normalizeRows(statsRes?.data);
    return {
      data: rows,
      error: null,
      count: statsRes?.count ?? null,
      source: "places_with_stats",
    };
  }

  if (!shouldFallbackFromPlacesWithStats(statsError)) {
    const rows = normalizeRows(statsRes?.data);
    return {
      data: rows,
      error: statsError,
      count: statsRes?.count ?? null,
      source: "places_with_stats",
    };
  }

  skipPlacesWithStatsView = true;
  if (!fallbackToPlaces) {
    return { data: [], error: null, count: null, source: "unavailable" };
  }
  let placesRes = await selectPlaceRows(client, "places", select, options, filters);
  if (placesRes?.error && select !== "*" && isMissingColumnSelectionError(placesRes.error)) {
    placesRes = await selectPlaceRows(client, "places", "*", options, filters);
  }
  const rows = normalizeRows(placesRes?.data);
  return {
    data: rows,
    error: placesRes?.error ?? null,
    count: placesRes?.count ?? null,
    source: "places",
  };
}

export async function fetchPlacesForAtlas({ client = supabase, filters } = {}) {
  let placesRes = await fetchAllPages(() =>
    selectPlaces(client, "places", PLACES_FALLBACK_SELECT_WITH_LEGACY_ID, undefined, filters)
  );
  if (placesRes?.error && isMissingColumnSelectionError(placesRes.error)) {
    placesRes = await fetchAllPages(() =>
      selectPlaces(client, "places", PLACES_FALLBACK_SELECT_WITH_INTEL, undefined, filters)
    );
  }
  if (placesRes?.error && isMissingColumnSelectionError(placesRes.error)) {
    placesRes = await fetchAllPages(() =>
      selectPlaces(client, "places", PLACES_FALLBACK_SELECT, undefined, filters)
    );
  }

  const baseRows = normalizeRows(placesRes?.data);
  const basePlaceIds = baseRows.map((row) => row?.id);
  let reviewStatsByPlaceId = null;
  let reviewStatsError = null;
  try {
    reviewStatsByPlaceId = await fetchReviewStatsByPlaceId(client, basePlaceIds);
  } catch (error) {
    reviewStatsError = error;
  }
  const normalizedRows = normalizePlaceStats(baseRows, reviewStatsByPlaceId);
  return {
    data: normalizedRows,
    error: placesRes?.error ?? null,
    statsError: reviewStatsError,
    count: placesRes?.count ?? null,
    source: "places",
  };
}

// The atlas counter only needs publication and city fields. Do not fetch venue
// descriptions, intelligence, coordinates and review statistics for a count.
export async function fetchPlacesForAtlasMetrics({ client = supabase } = {}) {
  let result = await fetchAllPages(() =>
    selectPlaces(client, "places", "id, name, city, seo_indexable, seo_quality_status")
  );
  if (result?.error && isMissingColumnSelectionError(result.error)) {
    result = await fetchAllPages(() => selectPlaces(client, "places", "id, name, city"));
  }
  return result;
}

export async function fetchTrendingPlacesForNews({ client = supabase, limit = 6 } = {}) {
  const boundedLimit = Math.min(Math.max(Number(limit) || 6, 1), 12);

  if (!skipPlacesWithStatsView) {
    const statsRes = await client
      .from("places_with_stats")
      .select(NEWS_TRENDING_SELECT)
      .order("review_count", { ascending: false, nullsFirst: false })
      .limit(boundedLimit);

    if (!statsRes?.error) {
      return {
        data: normalizePlaceStats(normalizeRows(statsRes.data), new Map()),
        error: null,
        count: statsRes.count ?? null,
        source: "places_with_stats",
      };
    }

    if (!shouldFallbackFromPlacesWithStats(statsRes.error)) {
      return {
        data: [],
        error: statsRes.error,
        count: statsRes.count ?? null,
        source: "places_with_stats",
      };
    }

    skipPlacesWithStatsView = true;
  }

  const placesRes = await client
    .from("places")
    .select("id, name, type, city, updated_at")
    .order("updated_at", { ascending: false, nullsFirst: false })
    .limit(boundedLimit);

  return {
    data: normalizePlaceStats(normalizeRows(placesRes?.data), new Map()),
    error: placesRes?.error ?? null,
    count: placesRes?.count ?? null,
    source: "places",
  };
}
