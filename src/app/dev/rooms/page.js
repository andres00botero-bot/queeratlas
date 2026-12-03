import { notFound } from "next/navigation";
import CommunityRooms from "@/components/community/CommunityRooms";
import { CommunityHero } from "@/components/community/CommunityChrome";

export const metadata = { robots: { index: false, follow: false } };
export default async function RoomsDesignPreview({ searchParams }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const preview = {
    rooms: [
      { id: "preview-city", name: "Copenhagen", description: "Local questions, places worth sharing, and plans around the city.", city: "copenhagen", kind: "city", following: true, muted: false, unread_count: 2, thread_count: 2, message_count: 3, participant_count: 3, latest_at: "2026-12-03T10:00:00Z" },
      { id: "preview-event", name: "A night out together", description: "A fictional event room for trying the design. Nothing here is published.", city: "berlin", kind: "event", event_id: "preview", event_name: "Demo event", following: false, unread_count: 0, thread_count: 1, message_count: 1, participant_count: 1, latest_at: "2026-12-02T18:00:00Z" },
    ],
    threads: [
      { id: "preview-t1", room_id: "preview-city", title: "Start here: say hello and share a local tip", author_id: "preview-ca", alias: "River", created_at: "2026-12-01T10:00:00Z", last_activity: "2026-12-03T10:00:00Z", message_count: 2, pinned: true },
      { id: "preview-t2", room_id: "preview-city", title: "Any good places for a quiet coffee?", author_id: "preview-luna", alias: "Luna", created_at: "2026-12-02T10:00:00Z", last_activity: "2026-12-02T10:00:00Z", message_count: 1, pinned: false },
      { id: "preview-t3", room_id: "preview-event", title: "Anyone else arriving early?", author_id: "preview-milo", alias: "Milo", created_at: "2026-12-02T18:00:00Z", last_activity: "2026-12-02T18:00:00Z", message_count: 1, pinned: false },
    ],
    messages: [
      { id: "preview-m1", thread_id: "preview-t1", user_id: "preview-ca", alias: "River", text: "Welcome to the Copenhagen room. Ask a local question, share a place you enjoyed, or start a plan around an event.\n\nKeep personal contact details out of the conversation.", created_at: "2026-12-01T10:00:00Z", ambassador_roles: ["city"] },
      { id: "preview-m2", thread_id: "preview-t1", user_id: "preview-user", alias: "AtlasFox", text: "Happy to be here. I am looking for a small gallery to visit this weekend.", created_at: "2026-12-03T10:00:00Z", ambassador_roles: [], reply_to: "preview-m1" },
      { id: "preview-m3", thread_id: "preview-t2", user_id: "preview-luna", alias: "Luna", text: "Somewhere relaxed where a solo visitor can read for a while?", created_at: "2026-12-02T10:00:00Z", ambassador_roles: [] },
      { id: "preview-m4", thread_id: "preview-t3", user_id: "preview-milo", alias: "Milo", text: "I am planning to arrive before the main crowd. Anyone else?", created_at: "2026-12-02T18:00:00Z", ambassador_roles: ["venue"] },
    ],
  };
  if ((await searchParams)?.scenario === "send-error") preview.failActions = ["send"];
  return <main className="min-h-screen bg-[radial-gradient(ellipse_at_90%_0%,#302043_0%,transparent_45%),linear-gradient(160deg,#131626,#0d0e18_70%)] px-4 py-8 pb-32 text-white sm:px-6"><div className="mx-auto max-w-6xl"><p className="mb-4 text-xs text-amber-200">Design preview · synthetic data · nothing is published</p><div className="mb-6 hidden lg:block"><CommunityHero memberName="AtlasFox" /></div><CommunityRooms preview={preview} /></div></main>;
}
