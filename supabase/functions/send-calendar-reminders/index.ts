import { createClient } from "npm:@supabase/supabase-js@2.100.1";
import webpush from "npm:web-push@3.6.7";
import { deliverCalendarReminder } from "./reminderDelivery.js";
import { deliverCalendarDigests } from "./digestDelivery.js";

const corsHeaders = { "content-type": "application/json" };

Deno.serve(async (request) => {
  if (request.method === "GET") {
    // The VAPID public key is intended for browsers. No private credentials or
    // calendar data are exposed; POST delivery still requires the cron secret.
    const publicKey = Deno.env.get("WEB_PUSH_VAPID_PUBLIC_KEY") || "";
    const ready = Boolean(publicKey && Deno.env.get("WEB_PUSH_VAPID_PRIVATE_KEY") && Deno.env.get("CALENDAR_REMINDER_CRON_SECRET"));
    return new Response(JSON.stringify({ publicKey: ready ? publicKey : "" }), {
      status: ready ? 200 : 503,
      headers: { ...corsHeaders, "access-control-allow-origin": "*", "cache-control": "public, max-age=300" },
    });
  }
  const expectedSecret = Deno.env.get("CALENDAR_REMINDER_CRON_SECRET") || "";
  if (!expectedSecret || request.headers.get("authorization") !== `Bearer ${expectedSecret}`) {
    return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), { status: 401, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const vapidPublicKey = Deno.env.get("WEB_PUSH_VAPID_PUBLIC_KEY") || "";
  const vapidPrivateKey = Deno.env.get("WEB_PUSH_VAPID_PRIVATE_KEY") || "";
  const vapidSubject = Deno.env.get("WEB_PUSH_VAPID_SUBJECT") || "mailto:hello@queeratlas.app";
  if (!supabaseUrl || !serviceKey || !vapidPublicKey || !vapidPrivateKey) {
    return new Response(JSON.stringify({ ok: false, error: "Missing calendar reminder environment variables" }), { status: 500, headers: corsHeaders });
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const dueBefore = new Date().toISOString();
  // An interrupted process may have sent its notification before crashing.
  // Expire its claim rather than redeliver and potentially alert twice.
  const { error: expiryError } = await supabase.from("member_calendar_reminders")
    .update({ status: "failed", last_error: "Delivery interrupted", updated_at: dueBefore })
    .eq("status", "sending").lt("updated_at", new Date(Date.now() - 15 * 60 * 1000).toISOString());
  if (expiryError) return new Response(JSON.stringify({ ok: false, error: "Reminder queue unavailable" }), { status: 500, headers: corsHeaders });
  const { data: reminders, error } = await supabase
    .from("member_calendar_reminders")
    .select("id,user_id,entry_client_id,mode,scheduled_for,attempt_count")
    .eq("status", "pending")
    .lte("scheduled_for", dueBefore)
    .order("scheduled_for", { ascending: true })
    .limit(100);

  if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: corsHeaders });

  let sent = 0;
  let failed = 0;
  let cancelled = 0;
  for (const reminder of reminders || []) {
    const attemptCount = Number(reminder.attempt_count || 0) + 1;
    const { data: claimed, error: claimError } = await supabase
      .from("member_calendar_reminders")
      .update({ status: "sending", attempt_count: attemptCount, updated_at: new Date().toISOString() })
      .eq("id", reminder.id)
      .eq("status", "pending")
      .eq("scheduled_for", reminder.scheduled_for)
      .select("id")
      .maybeSingle();
    if (claimError) { failed += 1; continue; }
    if (!claimed) continue;
    try {
      const result = await deliverCalendarReminder({
        reminder: { ...reminder, attempt_count: attemptCount }, client: supabase,
        sendPush: (subscription, payload) => webpush.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth_key } }, payload, { TTL: Math.max(1, Math.min(3600, Math.floor((Date.parse(reminder.scheduled_for) + 3600000 - Date.now()) / 1000))) }),
      });
      if (result === "sent") sent += 1;
      else if (result === "cancelled") cancelled += 1;
      else failed += 1;
    } catch { failed += 1; }
  }

  let digests;
  try {
    digests = await deliverCalendarDigests({ client: supabase,
      sendPush: (subscription, payload) => webpush.sendNotification({ endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth_key } }, payload, { TTL: 3600 }),
    });
  } catch {
    return new Response(JSON.stringify({ ok: false, processed: (reminders || []).length, sent, failed, cancelled,
      error: "Calendar digest queue unavailable" }), { status: 500, headers: corsHeaders });
  }
  return new Response(JSON.stringify({ ok: true, processed: (reminders || []).length, sent, failed, cancelled, digests }), { headers: corsHeaders });
});
