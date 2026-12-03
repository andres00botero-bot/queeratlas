import { validSharedAlias } from "./memberPrivacyModel.js";

export const MEMBER_SOCIAL_VERSION = 2;
export const MAX_MEMBER_INTERESTS = 8;

export function normalizeInterests(value = []) {
  const items = Array.isArray(value) ? value : String(value ?? "").split(",");
  const seen = new Set();
  return items.flatMap((item) => {
    const text = String(item || "").trim().slice(0, 40);
    const key = text.toLocaleLowerCase();
    if (!text || seen.has(key)) return [];
    seen.add(key);
    return [text];
  }).slice(0, MAX_MEMBER_INTERESTS);
}

export function normalizeSocialProfile(value = {}) {
  const text = (key, limit) => String(value[key] || "").trim().slice(0, limit);
  return {
    alias: text("alias", 40),
    bio: text("bio", 500),
    discovery_city: text("discovery_city", 80),
    shared_pronouns: text("shared_pronouns", 40),
    interests: normalizeInterests(value.interests),
    share_bio: value.share_bio !== false,
    share_city: value.share_city !== false,
    share_pronouns: value.share_pronouns !== false,
    share_interests: value.share_interests !== false,
    share_email: value.share_email === true,
    share_avatar: true,
    directory_listed: true,
    audience: "community",
  };
}

export function socialProfileComplete(value = {}) {
  const profile = normalizeSocialProfile(value);
  return validSharedAlias(profile.alias)
    && Boolean(profile.bio && profile.discovery_city && profile.shared_pronouns)
    && profile.interests.length > 0;
}

export function socialProfilePreview(value = {}) {
  const profile = normalizeSocialProfile(value);
  return {
    alias: profile.alias,
    bio: profile.share_bio ? profile.bio : "",
    discovery_city: profile.share_city ? profile.discovery_city : "",
    shared_pronouns: profile.share_pronouns ? profile.shared_pronouns : "",
    interests: profile.share_interests ? profile.interests : [],
    share_email: profile.share_email,
    share_avatar: true,
  };
}
