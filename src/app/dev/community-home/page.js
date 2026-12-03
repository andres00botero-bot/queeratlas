import { notFound } from "next/navigation";
import CommunityHome from "@/components/community/CommunityHome";
import { CommunityHero } from "@/components/community/CommunityChrome";

export const metadata = { robots: { index: false, follow: false } };
export default function CommunityHomePreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <main className="qa-page qa-community-page min-h-screen px-4 py-6 text-white sm:px-6 sm:py-8">
    <div className="qa-shell mx-auto max-w-7xl"><p className="mb-4 text-xs text-amber-200">Design preview · synthetic profile</p><CommunityHero memberName="AtlasFox" /><CommunityHome /></div>
  </main>;
}
