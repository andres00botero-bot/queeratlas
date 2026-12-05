const MAX_AGE_MS = 60 * 60 * 1000;

export function privateCalendarPayload(id) {
  return {
    title: "Queer Atlas",
    body: "You have something coming up. Open My Atlas to see the details.",
    tag: `calendar-${id}`,
    url: "/favorites?tab=calendar",
  };
}

// Keeping the worker injectable makes cancellation/retry behavior verifiable
// without sending notifications or using production member data.
export async function deliverCalendarReminder({ reminder, client, sendPush, now = Date.now() }) {
  const timestamp = new Date(now).toISOString();
  const update = (patch) => client.from("member_calendar_reminders").update({ ...patch, updated_at: timestamp })
    .eq("id", reminder.id).eq("status", "sending").eq("scheduled_for", reminder.scheduled_for);
  const finish = async (patch, outcome) => {
    const { error } = await update(patch);
    if (error) throw error;
    return outcome;
  };
  if (!Number.isFinite(Date.parse(reminder.scheduled_for)) || now - Date.parse(reminder.scheduled_for) > MAX_AGE_MS) {
    return finish({ status: "cancelled", last_error: "Reminder expired" }, "cancelled");
  }
  try {
    const { data: entry, error: entryError } = await client.from("member_calendar_entries")
      .select("source_type,source_id,date_key,status").eq("user_id", reminder.user_id)
      .eq("client_id", reminder.entry_client_id).maybeSingle();
    if (entryError) throw entryError;
    if (!entry || entry.status === "cancelled") return finish({ status: "cancelled", last_error: null }, "cancelled");
    if (entry.source_type === "event") {
      const { data: favorite, error: favoriteError } = await client.from("member_favorites")
        .select("favorite_id").eq("user_id", reminder.user_id)
        .eq("favorite_id", `event-${entry.source_id}`).maybeSingle();
      if (favoriteError) throw favoriteError;
      if (!favorite) return finish({ status: "cancelled", last_error: null }, "cancelled");
      // Withdrawn/deleted/rescheduled database events must never generate a
      // notification from a stale calendar snapshot. Seed events have string IDs.
      if (/^\d+$/.test(String(entry.source_id))) {
        const { data: event, error: eventError } = await client.from("events")
          .select("date").eq("id", entry.source_id).maybeSingle();
        if (eventError) throw eventError;
        if (!event || String(event.date).slice(0, 10) !== entry.date_key) {
          return finish({ status: "cancelled", last_error: "Event date changed or event removed" }, "cancelled");
        }
      }
    }
    const { data: subscriptions, error: subscriptionError } = await client.from("member_push_subscriptions")
      .select("id,endpoint,p256dh,auth_key").eq("user_id", reminder.user_id).eq("active", true).eq("calendar_enabled", true);
    if (subscriptionError) throw subscriptionError;
    if (!subscriptions?.length) return finish({ status: "cancelled", last_error: "No active push subscription" }, "cancelled");
    // Recheck after the reads: disabling or replacing the reminder while it was
    // being prepared must stop dispatch. Final updates are conditional too.
    const { data: current, error: currentError } = await client.from("member_calendar_reminders")
      .select("id").eq("id", reminder.id).eq("status", "sending")
      .eq("scheduled_for", reminder.scheduled_for).maybeSingle();
    if (currentError) throw currentError;
    if (!current) return "cancelled";
    let delivered = false;
    let retryable = false;
    for (const subscription of subscriptions) {
      try {
        await sendPush(subscription, JSON.stringify(privateCalendarPayload(reminder.id)));
        delivered = true;
      } catch (error) {
        if (error?.statusCode === 404 || error?.statusCode === 410) {
          await client.from("member_push_subscriptions").update({ active: false, updated_at: timestamp }).eq("id", subscription.id);
        } else retryable = true;
      }
    }
    // A partial success is not retried on every device: that creates duplicates.
    if (delivered) return finish({ status: "sent", delivered_at: timestamp, last_error: null }, "sent");
    return finish({ status: retryable && Number(reminder.attempt_count || 0) < 3 ? "pending" : "failed", last_error: "Push delivery unavailable" }, "failed");
  } catch {
    return finish({ status: Number(reminder.attempt_count || 0) < 3 ? "pending" : "failed", last_error: "Reminder preparation unavailable" }, "failed");
  }
}
