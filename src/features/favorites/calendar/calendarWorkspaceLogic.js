export function calendarDate(value) {
  const key = String(value || "").match(/^\d{4}-\d{2}-\d{2}/)?.[0] || "";
  const date = new Date(`${key}T12:00:00Z`);
  return key && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === key ? key : "";
}

export function calendarEntryTime(event = {}) {
  const value = String(event.time || event.start_time || event.hours || "").trim();
  return /^([01]\d|2[0-3]):[0-5]\d(?:$|\s|[-–—:])/.test(value) ? value.slice(0, 5) : "";
}

export function indexCalendarMonth(entries, cells) {
  const result = new Map(cells.map((cell) => [cell.dateKey, []]));
  for (const entry of entries) {
    const start = calendarDate(entry.dateKey);
    if (!start) continue;
    const last = entry.kind === "event" ? calendarDate(entry.raw?.end_date || entry.raw?.endDate) : start;
    const end = last && last >= start ? last : start;
    for (const [day, list] of result) if (day >= start && day <= end) list.push(entry);
  }
  return result;
}
