import { formatDateShort, formatDateTime } from "../../lib/dateDisplay.js";

export function timeAgo(value) {
  if (!value) return "Recently";
  const diffHours = Math.round((new Date() - new Date(value)) / 3600000);
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${Math.round(diffHours / 24)}d ago`;
}

export function formatDate(value) {
  return formatDateShort(value);
}

export function formatSavedTime(value) {
  return formatDateTime(value, { fallback: "Not saved yet" });
}

export function isWithinDays(value, days) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const now = Date.now();
  const diff = date.getTime() - now;
  const windowMs = days * 24 * 60 * 60 * 1000;
  return diff >= 0 && diff <= windowMs;
}

export function formatWeekRange(reference = new Date()) {
  const current = new Date(reference);
  const day = current.getDay();
  const diffToMonday = (day + 6) % 7;
  const start = new Date(current);
  start.setDate(current.getDate() - diffToMonday);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return `${start.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} - ${end.toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "short" }
  )}`;
}

export function normalizeCityKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\s+/g, " ");
}

export function formatCityLabel(value) {
  const compact = String(value || "")
    .trim()
    .replaceAll("_", " ")
    .replaceAll("-", " ");
  if (!compact) return "";
  return compact.replace(/\b\w/g, (char) => char.toUpperCase());
}

export function isMissingTableError(error) {
  if (!error) return false;
  const code = String(error.code || "");
  const message = String(error.message || "").toLowerCase();
  return code === "42P01" || code === "PGRST205" || message.includes("does not exist");
}

export const FAVORITES_STORAGE_KEY = "qa_favorites";
export const ADDED_STORAGE_KEY = "qa_added";

export const INITIAL_NOW_TS = Date.now();

export function isPresenceActiveNow(presence) {
  if (!presence?.lastSeenAt) return false;
  return new Date(presence.lastSeenAt).getTime() >= Date.now() - 5 * 60 * 1000;
}
