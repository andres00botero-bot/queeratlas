export function openEventCard(clickEvent, event, openEvent) {
  // Calendar, quality and title buttons keep their own actions. The remaining
  // card surface opens details without nesting one button inside another.
  if (clickEvent.target.closest("button, a, input, select, textarea, [role='button']")) return;
  openEvent(event);
}
