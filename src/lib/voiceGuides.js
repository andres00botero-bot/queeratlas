export const isVoiceGuide = item => String(item?.id || "").startsWith("member-guide-");
export const canEditVoiceGuide = (item, userId, isAdmin = false) => isVoiceGuide(item) && Boolean(userId) &&
  (isAdmin || String(item.createdBy || item.created_by || "") === String(userId));
export const voiceGuidePath = id => `/now/voices?guide=${encodeURIComponent(String(id))}`;

export function mapVoiceGuideRow(row) {
  return { id: row.id, title: row.title, city: row.city, summary: row.summary,
    whyItMatters: row.why_it_matters, sourceName: row.source_name, date: row.date,
    createdAt: row.created_at, updatedAt: row.updated_at || row.created_at, createdBy: row.created_by, guideFocus: row.guide_focus || "",
    voiceVenueId: row.voice_venue_id == null ? null : String(row.voice_venue_id) };
}

export function voiceGuideFields(body) {
  const fields = { title: String(body.title || "").trim(), city: String(body.city || "").trim(),
    guide_focus: String(body.focus || "").trim(), summary: String(body.summary || "").trim(),
    why_it_matters: String(body.content || "").trim(), voice_venue_id: body.venueId == null ? null : String(body.venueId) };
  if (!fields.title || !fields.city || !fields.guide_focus || !fields.summary || !fields.why_it_matters ||
      fields.title.length>240 || fields.city.length>120 || fields.guide_focus.length>240 ||
      fields.summary.length>6000 || fields.why_it_matters.length>60000 ||
      (fields.voice_venue_id!==null && !/^[1-9]\d{0,15}$/.test(fields.voice_venue_id))) {
    throw new Error("Complete the guide fields and choose a valid venue, or leave it unlinked.");
  }
  return fields;
}
