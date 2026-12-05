import { cityCoreConfig } from "./cityCore.js";
import { isSupportedLocale } from "./i18n/locales.js";

const citySlugs = new Set(Object.keys(cityCoreConfig).map((city) => city.replaceAll("_", "-")));

// Keep sign-in returns inside known public city guides or the established
// member destinations. Never accept protocol-relative or encoded path escapes.
export function memberReturnTarget(value) {
  const raw = String(value || "").trim();
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\\u0000-\u0020]/.test(raw)) return "/";
  let url;
  try { url = new URL(raw, "https://www.queeratlas.app"); } catch { return "/"; }
  if (url.origin !== "https://www.queeratlas.app") return "/";
  const segments = url.pathname.split("/").filter(Boolean);
  if (isSupportedLocale(segments[0])) segments.shift();
  if (segments.length === 0 || (segments.length === 1 && (citySlugs.has(segments[0]) || ["privacy-settings", "ambassador"].includes(segments[0])))) return `${url.pathname}${url.search}`;
  return "/";
}
