export function savedItemKey(item) {
  return item.savedType === "event" ? `event-${item.id}` : String(item.id);
}

export function savedItemCategory(item) {
  if (item.savedType === "event") return "events";
  const type = String(item.type || item.category || "").toLowerCase().replace(/[-_ ]/g, "");
  if (/hotel|accommodation|guesthouse/.test(type)) return "hotels";
  if (/sauna/.test(type)) return "saunas";
  if (/cafe|café|coffee/.test(type)) return "cafes";
  if (/restaurant|food/.test(type)) return "restaurants";
  if (/store|shop/.test(type)) return "stores";
  if (/club|disco/.test(type)) return "clubs";
  if (/bar|pub/.test(type)) return "bars";
  return "other";
}

export function savedCityKey(city) {
  return String(city || "").trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

export function itemDateKey(item) {
  const raw = String(item.date || item.start_date || "");
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})(?:T|$| )/);
  if (!match) return "";
  const parsed = new Date(`${match[1]}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === match[1] ? match[1] : "";
}

export function localTodayKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function itemEndDateKey(item) {
  const start = itemDateKey(item);
  const end = itemDateKey({ date: item.end_date || item.endDate || "" });
  return end && end >= start ? end : start;
}

export function filterCollectionItems(items, { search = "", city = "", category = "all", collection = null, period = "upcoming", today = localTodayKey() } = {}) {
  const query = search.trim().toLocaleLowerCase();
  const members = collection ? new Set(collection.itemIds) : null;
  return items.filter((item) => {
    if (members && !members.has(savedItemKey(item))) return false;
    if (city && savedCityKey(item.city) !== city) return false;
    if (category !== "all" && savedItemCategory(item) !== category) return false;
    if (query && !`${item.name || ""} ${savedCityKey(item.city)}`.toLocaleLowerCase().includes(query)) return false;
    if (item.savedType === "event") {
      const date = itemEndDateKey(item);
      if (period === "past" ? !date || date >= today : date && date < today) return false;
    } else if (period === "past") return false;
    return true;
  });
}

