import { supabase } from "@/lib/supabase";

export const EMPTY_ATLAS_COLLECTIONS = Object.freeze({ collections: Object.freeze([]), notes: Object.freeze({}), followedCities: Object.freeze([]) });
export const ATLAS_COLLECTION_LIMITS = Object.freeze({ collections: 24, name: 60, items: 500, notes: 1000, note: 500, cities: 24, bytes: 180000 });
const TABLE = "member_atlas_collections";
const ITEM_ID = /^(?:[0-9]+|event-[A-Za-z0-9._:-]{1,120})$/;
const COLLECTION_ID = /^[A-Za-z0-9_-]{1,80}$/;
const CITY_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const USER_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const plainObject = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype);
const invalid = () => Object.assign(new Error("atlas_collections_invalid"), { code: "atlas_collections_invalid" });

// Reject an invalid edit instead of silently truncating a member's private data.
export function normalizeAtlasCollections(document) {
  if (!plainObject(document) || Object.keys(document).some((key) => !["collections", "notes", "followedCities"].includes(key)) ||
      !Array.isArray(document.collections) || !plainObject(document.notes) || document.collections.length > ATLAS_COLLECTION_LIMITS.collections) throw invalid();
  const ids = new Set();
  const collections = document.collections.map((entry) => {
    if (!plainObject(entry) || Object.keys(entry).some((key) => !["id", "name", "itemIds"].includes(key)) ||
        typeof entry.id !== "string" || !COLLECTION_ID.test(entry.id) || ids.has(entry.id) ||
        typeof entry.name !== "string" || !entry.name.trim() || Array.from(entry.name.trim()).length > ATLAS_COLLECTION_LIMITS.name ||
        !Array.isArray(entry.itemIds) || entry.itemIds.length > ATLAS_COLLECTION_LIMITS.items ||
        entry.itemIds.some((id) => typeof id !== "string" || !ITEM_ID.test(id))) throw invalid();
    ids.add(entry.id);
    return { id: entry.id, name: entry.name.trim(), itemIds: [...new Set(entry.itemIds)] };
  });
  if (Object.keys(document.notes).length > ATLAS_COLLECTION_LIMITS.notes) throw invalid();
  const notes = Object.fromEntries(Object.entries(document.notes).map(([id, note]) => {
    if (!ITEM_ID.test(id) || typeof note !== "string" || Array.from(note).length > ATLAS_COLLECTION_LIMITS.note) throw invalid();
    return [id, note];
  }).filter(([, note]) => note.trim()));
  const rawCities = Object.hasOwn(document, "followedCities") ? document.followedCities : [];
  if (!Array.isArray(rawCities) || rawCities.length > ATLAS_COLLECTION_LIMITS.cities ||
      rawCities.some((city) => typeof city !== "string")) throw invalid();
  const followedCities = [...new Set(rawCities.map((city) => city.trim().toLowerCase().replaceAll("_", "-")))];
  if (followedCities.some((city) => city.length > 80 || !CITY_SLUG.test(city))) throw invalid();
  const normalized = { collections, notes, followedCities };
  if (new TextEncoder().encode(JSON.stringify(normalized)).length > ATLAS_COLLECTION_LIMITS.bytes) throw invalid();
  return normalized;
}

function failure(error, extra = {}) {
  const code = String(error?.code || "");
  return { data: null, revision: null, error, unavailable: ["42P01", "PGRST205"].includes(code), conflict: false, ...extra };
}

export async function loadAtlasCollections(userId, { client = supabase } = {}) {
  if (!USER_ID.test(String(userId || ""))) return failure(invalid());
  try {
    const { data, error } = await client.from(TABLE).select("document,revision").eq("user_id", userId).maybeSingle();
    if (error) return failure(error);
    return { data: data ? normalizeAtlasCollections(data.document) : { collections: [], notes: {}, followedCities: [] }, revision: data?.revision || 0, error: null, unavailable: false, conflict: false };
  } catch (error) { return failure(error); }
}

export async function saveAtlasCollections(userId, document, { revision, client = supabase } = {}) {
  if (!USER_ID.test(String(userId || "")) || !Number.isSafeInteger(revision) || revision < 0) return failure(invalid());
  try {
    const normalized = normalizeAtlasCollections(document);
    const table = client.from(TABLE);
    const query = revision === 0
      ? table.insert({ user_id: userId, document: normalized, revision: 1 })
      : table.update({ document: normalized, revision: revision + 1 }).eq("user_id", userId).eq("revision", revision);
    const { data, error } = await query.select("document,revision").maybeSingle();
    if (error) return failure(error, { conflict: error.code === "23505" });
    if (!data) return failure(Object.assign(new Error("atlas_collections_conflict"), { code: "atlas_collections_conflict" }), { conflict: true });
    return { data: normalizeAtlasCollections(data.document), revision: data.revision, error: null, unavailable: false, conflict: false };
  } catch (error) { return failure(error); }
}
