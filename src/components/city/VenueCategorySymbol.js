import { getCategoryMarkerAppearance } from "@/features/city/categoryMapMarker";

export default function VenueCategorySymbol({ type, className }) {
  const { path, color, filled } = getCategoryMarkerAppearance(type);
  return <span className={className} style={{ color }} aria-hidden="true">
    <svg viewBox="0 0 24 24" width="26" height="26" focusable="false">
      <path d={path} fill={filled ? "currentColor" : "none"} fillRule="evenodd" stroke={filled ? "none" : "currentColor"} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>;
}
