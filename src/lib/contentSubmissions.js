import { supabase } from "@/lib/supabase";

const SUBMISSIONS_TABLE = "qa_content_submissions";

function normalizeText(value = "") {
  return String(value || "").trim();
}

function normalizeEntityType(value = "") {
  const allowed = new Set(["place", "event", "service", "community_story", "community_guide", "collection_nomination"]);
  const normalized = normalizeText(value).toLowerCase();
  return allowed.has(normalized) ? normalized : "";
}

function normalizeActionType(value = "") {
  const allowed = new Set(["create", "update", "delete_request"]);
  const normalized = normalizeText(value).toLowerCase();
  return allowed.has(normalized) ? normalized : "create";
}

function parseMissingColumnName(error) {
  const text = `${error?.code || ""} ${error?.message || ""} ${error?.details || ""}`;
  const matchPrimary = text.match(/column\s+["']?([a-z0-9_]+)["']?\s+does not exist/i);
  if (matchPrimary?.[1]) return String(matchPrimary[1]).toLowerCase();
  const matchSchemaCache = text.match(/'([a-z0-9_]+)'\s+column/i);
  if (matchSchemaCache?.[1]) return String(matchSchemaCache[1]).toLowerCase();
  const matchPostgrest = text.match(/could not find(?: the)?\s+["']([a-z0-9_]+)["']\s+column/i);
  if (matchPostgrest?.[1]) return String(matchPostgrest[1]).toLowerCase();
  return "";
}

function normalizeEventSubmissionPayload(payload = {}) {
  const next = { ...(payload || {}) };
  const startDate = normalizeText(next.start_date || next.startDate || next.date);
  const endDate = normalizeText(next.end_date || next.endDate || startDate);
  const ticketUrl = normalizeText(next.ticket_url || next.ticketUrl);

  delete next.startDate;
  delete next.endDate;
  delete next.ticketUrl;

  if (startDate) {
    next.date = startDate;
    next.start_date = startDate;
  }
  if (endDate) next.end_date = endDate;
  if (ticketUrl) next.ticket_url = ticketUrl;

  return next;
}

export function isMissingTableError(error) {
  if (!error) return false;
  const code = String(error.code || "").toUpperCase();
  const message = String(error.message || "").toLowerCase();
  return code === "42P01" || code === "PGRST205" || message.includes("does not exist");
}

export async function createContentSubmission({
  entityType,
  actionType = "create",
  city = "",
  title = "",
  payload = {},
  user = null,
  isTrustedContributor = false,
  client = supabase,
} = {}) {
  const normalizedEntityType = normalizeEntityType(entityType);
  const submittedBy = String(user?.id || "").trim();
  if (!normalizedEntityType || !submittedBy) {
    return { data: null, error: new Error("Missing submission identity."), tableMissing: false };
  }

  const insertPayload = {
    entity_type: normalizedEntityType,
    action_type: normalizeActionType(actionType),
    city: normalizeText(city) || null,
    title: normalizeText(title) || null,
    payload: payload && typeof payload === "object" ? payload : {},
    submitted_by: submittedBy,
    submitted_by_email: normalizeText(user?.email || "") || null,
    submitted_by_name: normalizeText(user?.memberName || "Member") || "Member",
    is_trusted_contributor: Boolean(isTrustedContributor),
    status: "pending",
  };

  const { data, error } = await client
    .from(SUBMISSIONS_TABLE)
    .insert([insertPayload])
    .select("*")
    .single();

  return {
    data: data || null,
    error: error || null,
    tableMissing: isMissingTableError(error),
  };
}

export async function listContentSubmissions({
  status = "pending",
  limit = 80,
  client = supabase,
} = {}) {
  let query = client
    .from(SUBMISSIONS_TABLE)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (normalizeText(status)) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  return {
    data: Array.isArray(data) ? data : [],
    error: error || null,
    tableMissing: isMissingTableError(error),
  };
}

export async function updateContentSubmissionStatus({
  submissionId,
  status,
  reviewer = null,
  adminNote = "",
  client = supabase,
} = {}) {
  const allowed = new Set(["pending", "approved", "rejected", "needs_changes"]);
  const normalizedStatus = normalizeText(status).toLowerCase();
  if (!allowed.has(normalizedStatus)) {
    return { data: null, error: new Error("Invalid status."), tableMissing: false };
  }

  const payload = {
    status: normalizedStatus,
    admin_note: normalizeText(adminNote) || null,
    reviewed_at: new Date().toISOString(),
    reviewed_by: normalizeText(reviewer?.id || "") || null,
    reviewed_by_email: normalizeText(reviewer?.email || "") || null,
  };

  const { data, error } = await client
    .from(SUBMISSIONS_TABLE)
    .update(payload)
    .eq("id", submissionId)
    .select("*")
    .single();

  return {
    data: data || null,
    error: error || null,
    tableMissing: isMissingTableError(error),
  };
}

export async function updateContentSubmissionDraft({
  submissionId,
  title = "",
  city = "",
  payload = {},
  client = supabase,
} = {}) {
  if (!normalizeText(submissionId)) {
    return { data: null, error: new Error("Missing submission id."), tableMissing: false };
  }

  const { data, error } = await client
    .from(SUBMISSIONS_TABLE)
    .update({
      title: normalizeText(title) || null,
      city: normalizeText(city) || null,
      payload: payload && typeof payload === "object" ? payload : {},
    })
    .eq("id", submissionId)
    .eq("status", "pending")
    .select("*")
    .single();

  return {
    data: data || null,
    error: error || null,
    tableMissing: isMissingTableError(error),
  };
}

async function insertWithFallback(table, payload, client = supabase) {
  let workingPayload = { ...(payload || {}) };
  let lastError = null;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const result = await client.from(table).insert([workingPayload]).select("*").single();
    if (!result.error) {
      return { data: result.data || null, error: null, tableMissing: false };
    }

    if (isMissingTableError(result.error)) {
      return { data: null, error: result.error, tableMissing: true };
    }

    const missingColumn = parseMissingColumnName(result.error);
    if (!missingColumn || !(missingColumn in workingPayload)) {
      lastError = result.error;
      break;
    }

    const protectedIntelColumns = new Set(["venue_intel", "event_intel", "service_intel"]);
    const intelValue = workingPayload[missingColumn];
    if (
      protectedIntelColumns.has(missingColumn) &&
      intelValue &&
      typeof intelValue === "object" &&
      !Array.isArray(intelValue) &&
      Object.keys(intelValue).length > 0
    ) {
      return {
        data: null,
        error: new Error("Practical intelligence cannot be published until supabase/entity-intelligence-v2.sql has been run."),
        tableMissing: false,
      };
    }

    const nextPayload = { ...workingPayload };
    delete nextPayload[missingColumn];
    workingPayload = nextPayload;
    lastError = result.error;
  }

  return { data: null, error: lastError || new Error(`Could not insert ${table}.`), tableMissing: false };
}

function resolvePublishTarget(entityType = "") {
  const normalized = normalizeEntityType(entityType);
  if (normalized === "place") return "places";
  if (normalized === "event") return "events";
  if (normalized === "service") return "services";
  if (normalized === "community_story") return "qa_world_news";
  if (normalized === "community_guide") return "qa_world_news";
  if (normalized === "collection_nomination") return "submission_status_only";
  return "";
}

function buildCommunityVoiceNewsRow(submission = {}) {
  const payload = submission?.payload && typeof submission.payload === "object" ? submission.payload : {};
  const isGuide = normalizeEntityType(submission?.entity_type) === "community_guide";
  const voiceLabel = isGuide ? "Member guide" : "Member story";
  const sourceName = normalizeText(
    payload.source_name || `${submission?.submitted_by_name || "Member"} | ${voiceLabel}`
  );
  const idPrefix = isGuide ? "member-guide" : "member-story";
  const fallbackId = `${idPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const requestedId = normalizeText(payload.id || `${idPrefix}-${submission?.id || fallbackId}`);

  return {
    id: isGuide && !requestedId.startsWith("member-guide-") ? `member-guide-${submission?.id || fallbackId}` : requestedId,
    title: normalizeText(payload.title || payload.name || submission?.title || (isGuide ? "Community guide" : "Community story")),
    city: normalizeText(payload.city || submission?.city || "Global"),
    category: normalizeText(payload.category || "culture_tip"),
    date: normalizeText(payload.date || new Date().toISOString().slice(0, 10)),
    summary: normalizeText(payload.summary || payload.description || (isGuide ? "Practical member-made city guidance." : "Member report from the community.")),
    why_it_matters: normalizeText(
      payload.why_it_matters ||
        payload.whyItMatters ||
        payload.content ||
        payload.details ||
        (isGuide ? "Community-made planning help with local context." : "Community-grounded signal to help others plan safer choices.")
    ),
    source_name: sourceName || voiceLabel,
    created_by: normalizeText(submission?.submitted_by || "") || null,
    ...(isGuide ? { guide_focus: normalizeText(payload.focus), voice_venue_id: payload.voice_venue_id || null } : {}),
    created_by_email: normalizeText(submission?.submitted_by_email || "") || null,
  };
}

export async function publishContentSubmission({
  submission,
  reviewer = null,
  client = supabase,
} = {}) {
  const targetTable = resolvePublishTarget(submission?.entity_type);
  if (!targetTable) {
    return { data: null, error: new Error("Unknown submission entity type."), tableMissing: false };
  }

  if (targetTable === "submission_status_only") {
    return updateContentSubmissionStatus({
      submissionId: submission?.id,
      status: "approved",
      reviewer,
      adminNote: "",
      client,
    });
  }

  let payload = submission?.payload && typeof submission.payload === "object" ? { ...submission.payload } : {};
  if (targetTable === "events") {
    payload = normalizeEventSubmissionPayload(payload);
  }
  if (["places", "events", "global_events", "services"].includes(targetTable) && !payload.created_by) {
    payload.created_by = normalizeText(submission?.submitted_by || "") || null;
  }

  if (targetTable === "qa_world_news") {
    payload = buildCommunityVoiceNewsRow(submission);
  }

  if (submission?.action_type === "update" && ["places", "events", "services", "qa_world_news"].includes(targetTable)) {
    const targetId = normalizeText(payload.id || payload.target_id);
    if (!targetId) {
      return { data: null, error: new Error("Update submission is missing its target."), tableMissing: false };
    }

    if (targetTable === "qa_world_news") {
      const { data: original, error } = await client.from(targetTable).select("id,created_by,source_name,date,category")
        .eq("id", targetId).maybeSingle();
      if (error || !original || !String(targetId).startsWith("member-guide-") ||
          String(original.created_by || "") !== String(submission.submitted_by || "")) {
        return { data: null, error: new Error("This guide update does not belong to its author."), tableMissing: false };
      }
      payload.created_by = original.created_by;
      payload.source_name = original.source_name;
      payload.date = original.date;
      payload.category = original.category;
      delete payload.created_by_email;
    }

    delete payload.id;
    delete payload.target_id;
    delete payload.update_kind;
    delete payload.member_note;
    delete payload.checked_method;
    delete payload.still_open;

    if (Object.keys(payload).length === 0) {
      return updateContentSubmissionStatus({
        submissionId: submission?.id,
        status: "approved",
        reviewer,
        adminNote: "Reviewed signal; no direct entity fields changed.",
        client,
      });
    }

    const { data, error } = await client
      .from(targetTable)
      .update(payload)
      .eq("id", targetId)
      .select("*")
      .single();

    if (error) {
      return { data: null, error, tableMissing: isMissingTableError(error) };
    }

    const statusResult = await updateContentSubmissionStatus({
      submissionId: submission?.id,
      status: "approved",
      reviewer,
      adminNote: "",
      client,
    });
    if (statusResult.error) {
      return { data, error: statusResult.error, tableMissing: statusResult.tableMissing };
    }

    return { data, error: null, tableMissing: false };
  }

  const insertResult = await insertWithFallback(targetTable, payload, client);
  if (insertResult.error) {
    return insertResult;
  }

  const statusResult = await updateContentSubmissionStatus({
    submissionId: submission?.id,
    status: "approved",
    reviewer,
    adminNote: "",
    client,
  });
  if (statusResult.error) {
    return { data: insertResult.data, error: statusResult.error, tableMissing: statusResult.tableMissing };
  }

  return { data: insertResult.data, error: null, tableMissing: false };
}
