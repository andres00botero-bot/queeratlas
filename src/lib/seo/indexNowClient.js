export async function notifyIndexNowUrls({
  urls = [],
  accessToken = "",
  source = "admin-publish",
} = {}) {
  const token = String(accessToken || "").trim();
  if (!token || !Array.isArray(urls) || urls.length === 0) {
    return { ok: false, skipped: true };
  }

  try {
    const response = await fetch("/api/admin/indexnow", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ urls, source }),
    });
    const result = await response.json().catch(() => null);
    return result || { ok: response.ok };
  } catch {
    return { ok: false, skipped: true };
  }
}

// The database confirms the id before we notify. A rename also retires the old URL.
export async function notifyAdminEntityChange(client, type, previous, confirmed, nextName = null) {
  if (!confirmed?.id || !previous?.city || !previous?.name || !["place", "event", "service"].includes(type)) {
    return { ok: false, skipped: true };
  }
  try {
    const { data } = await client.auth.getSession();
    const accessToken = data?.session?.access_token;
    if (!accessToken) return { ok: false, skipped: true };
    const { buildPublishedEntityIndexNowUrls } = await import("./indexNow.js");
    const entity = { id: confirmed.id, city: previous.city, name: previous.name };
    const urls = new Set(buildPublishedEntityIndexNowUrls(type, entity));
    if (nextName !== null) {
      for (const url of buildPublishedEntityIndexNowUrls(type, { ...entity, name: nextName })) urls.add(url);
    }
    return await notifyIndexNowUrls({
      urls: [...urls],
      accessToken,
      source: nextName === null ? "admin-delete" : "admin-update",
    });
  } catch {
    // Search notifications must never turn a committed edit into a failed save.
    return { ok: false, skipped: true };
  }
}
