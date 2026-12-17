"use client";

import { useLocale } from "@/components/i18n/LocaleProvider";
import { venueEventsCopy } from "@/lib/i18n/venueEvents";
import DescriptionEditor from "@/components/ui/DescriptionEditor";
import DateInput from "@/components/ui/DateInput";
import VibeTagPicker from "@/components/ui/VibeTagPicker";
import PracticalIntelFields from "@/components/city/PracticalIntelFields";
import VenueLocationPicker from "@/components/location/VenueLocationPicker";

export default function AddEventInlineForm({
  addEventFormRef,
  linkedVenue,
  eventName,
  setEventName,
  eventDescription,
  setEventDescription,
  eventVibeTags,
  setEventVibeTags,
  eventVibe,
  setEventVibe,
  eventLink,
  setEventLink,
  eventTicketUrl,
  setEventTicketUrl,
  eventAddress,
  setEventAddress,
  city,
  eventLocation,
  setEventLocation,
  eventStartDate,
  setEventStartDate,
  eventEndDate,
  setEventEndDate,
  eventHours,
  setEventHours,
  eventEntryWait,
  setEventEntryWait,
  eventBestArrival,
  setEventBestArrival,
  eventCrowdMix,
  setEventCrowdMix,
  eventDressCode,
  setEventDressCode,
  eventHostInclusivity,
  setEventHostInclusivity,
  onSaveEvent,
}) {
  const { locale } = useLocale();
  const copy = venueEventsCopy(locale);
  return (
    <div ref={addEventFormRef} className="mb-6 space-y-3 rounded-[28px] border border-violet-300/12 bg-[linear-gradient(180deg,rgba(28,19,56,0.92),rgba(14,14,14,0.96))] p-5 shadow-[0_18px_50px_rgba(139,92,246,0.08)]">
      {linkedVenue && <div className="rounded-2xl border border-cyan-200/25 bg-cyan-200/5 p-3"><p className="text-sm font-semibold text-cyan-100">{copy.linked} {linkedVenue.name}</p><p className="mt-1 text-xs text-white/65">{copy.linkHint}</p></div>}
      <input value={eventName} onChange={(event) => setEventName(event.target.value)} placeholder="Event name" className="w-full rounded-2xl border border-white/10 bg-black/30 p-3 outline-none" />
      <DescriptionEditor value={eventDescription} onChange={setEventDescription} placeholder="What is this event?" />
      <VibeTagPicker
        value={eventVibeTags}
        onChange={setEventVibeTags}
        tone="violet"
        title="Event vibe tags"
        hint="Choose up to 4 tags for search and trip planner."
      />
      <input
        value={eventVibe}
        onChange={(event) => setEventVibe(event.target.value)}
        placeholder="Legacy vibe label (optional)"
        className="w-full rounded-2xl border border-white/10 bg-black/30 p-3 outline-none"
      />
      <input value={eventLink} onChange={(event) => setEventLink(event.target.value)} placeholder="Event link (Instagram, RA, etc)" className="w-full rounded-2xl border border-white/10 bg-black/30 p-3 outline-none" />
      <label className="block rounded-2xl border border-emerald-200/28 bg-emerald-200/[0.10] p-3">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-100">
          Ticket URL / Get tickets button
        </span>
        <span className="mt-1 block text-xs text-emerald-50/70">
          Optional. Paste the page where people can buy tickets for this event.
        </span>
        <input
          value={eventTicketUrl}
          onChange={(event) => setEventTicketUrl(event.target.value)}
          placeholder="https://tickets.example.com/event"
          className="mt-2 w-full rounded-2xl border border-emerald-100/24 bg-black/35 p-3 outline-none focus:border-emerald-100/55"
        />
      </label>
      <VenueLocationPicker
        entityLabel="Event"
        inputId="city-event-location-address"
        address={eventAddress}
        city={city}
        location={eventLocation}
        onAddressChange={setEventAddress}
        onLocationChange={setEventLocation}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-white/55">From</p>
          <DateInput value={eventStartDate} onChange={(event) => setEventStartDate(event.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 p-3 outline-none" tone="violet" />
        </div>
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-white/55">To</p>
          <DateInput value={eventEndDate} onChange={(event) => setEventEndDate(event.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 p-3 outline-none" tone="violet" />
        </div>
      </div>
      <p className="text-[11px] text-white/50">Leave &quot;To&quot; empty for single-day events.</p>
      <input
        value={eventHours}
        onChange={(event) => setEventHours(event.target.value)}
        placeholder="Opening hours (for example Doors 20:00–03:00)"
        className="w-full rounded-2xl border border-white/10 bg-black/30 p-3 outline-none"
      />
      <PracticalIntelFields
        title="Practical event intelligence"
        description="Optional details for the actual event experience, not just the venue."
        tone="violet"
        fields={[
          { key: "entry", label: "Entry wait", value: eventEntryWait, onChange: setEventEntryWait, placeholder: "For example: usually 15 minutes after 22:00" },
          { key: "arrival", label: "Best arrival time", value: eventBestArrival, onChange: setEventBestArrival, placeholder: "For example: arrive by 21:30 for the opening show" },
          { key: "crowd", label: "Attendee mix", value: eventCrowdMix, onChange: setEventCrowdMix, placeholder: "Describe locals, visitors and the community mix" },
          { key: "dress", label: "Dress code in practice", value: eventDressCode, onChange: setEventDressCode, placeholder: "What do people actually wear?" },
          { key: "inclusion", label: "Host and security inclusion", value: eventHostInclusivity, onChange: setEventHostInclusivity, placeholder: "Share a factual inclusion or accessibility signal", wide: true },
        ]}
      />
      <button disabled={!eventLocation} onClick={onSaveEvent} className="w-full rounded-2xl bg-gradient-to-r from-violet-300 to-fuchsia-200 py-3 font-semibold text-black disabled:cursor-not-allowed disabled:opacity-45">
        Save event
      </button>
    </div>
  );
}
