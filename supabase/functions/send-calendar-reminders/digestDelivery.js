export function privateCalendarDigestPayload(day, count) {
  return {
    title: "Queer Atlas",
    body: `You have ${count} ${count === 1 ? "event" : "events"} in your calendar today.`,
    tag: `calendar-day-${day}`,
    url: `/favorites?tab=calendar&date=${encodeURIComponent(day)}`,
  };
}

// The service-only RPC atomically advances a bounded due queue and claims each
// owner/day once. Do not retry failed claims or expose calendar content on lockscreens.
export async function deliverCalendarDigests({ client, sendPush }) {
  const { data: claims, error } = await client.rpc("claim_member_calendar_digests", { p_limit: 100 });
  if (error) throw error;
  if (!claims?.length) return { claimed: 0, sent: 0, failed: 0 };
  const owners = claims.map((claim) => claim.user_id);
  const [subscriptions, preferences] = await Promise.all([
    client.from("member_push_subscriptions").select("id,user_id,endpoint,p256dh,auth_key")
      .in("user_id", owners).eq("active", true).eq("calendar_enabled", true),
    client.from("member_calendar_digest_preferences").select("user_id").in("user_id", owners).eq("enabled", true),
  ]);
  if (subscriptions.error) throw subscriptions.error;
  if (preferences.error) throw preferences.error;
  const enabled = new Set((preferences.data || []).map((row) => row.user_id));
  let sent = 0;
  let failed = 0;
  for (const claim of claims) {
    if (!enabled.has(claim.user_id)) continue;
    const count = Number(claim.item_count);
    if (!Number.isSafeInteger(count) || count < 1) continue;
    let delivered = false;
    for (const subscription of (subscriptions.data || []).filter((row) => row.user_id === claim.user_id)) {
      try {
        await sendPush(subscription, JSON.stringify(privateCalendarDigestPayload(claim.local_day, count)));
        delivered = true;
      } catch (error) {
        if ([404, 410].includes(error?.statusCode)) {
          const { error: deactivateError } = await client.from("member_push_subscriptions")
            .update({ active: false, updated_at: new Date().toISOString() }).eq("id", subscription.id);
          if (deactivateError) throw deactivateError;
        }
      }
    }
    if (delivered) sent += 1;
    else failed += 1;
  }
  return { claimed: claims.length, sent, failed };
}
