const NON_PUBLIC_STATUSES = new Set(["draft", "hold", "rejected", "blocked", "not_published"]);

// Publication and search-engine indexing are separate decisions: a published
// noindex listing remains available to visitors. Check both legacy status fields.
export function isPubliclyVisible(entity) {
  return Boolean(entity && typeof entity === "object" &&
    [entity.seo_quality_status, entity.status].every((value) =>
      !NON_PUBLIC_STATUSES.has(String(value || "").trim().toLowerCase()),
    ));
}
