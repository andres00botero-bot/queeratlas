import { notFound } from "next/navigation";
import { PrivateMemberDirectory, PrivateMemberProfile } from "@/components/community/MemberSocial";
import MemberPrivacySettings from "@/components/community/MemberPrivacy";

export const metadata = { robots: { index: false, follow: false } };
export default async function MemberPrivacyDesignPreview({ searchParams }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const preview = {
    version: 2,
    profile_complete: true,
    eligible: true,
    directory_open: true,
    profile: {
      user_id: "design-preview",
      social_version: 2,
      audience: "community",
      directory_listed: true,
      alias: "AtlasFox",
      bio: "Art galleries in the morning, good coffee after a long walk, and finding a small music venue with friends. Happy to trade favourite city tips.",
      discovery_city: "Barcelona",
      shared_pronouns: "they/them",
      interests: ["Live music", "Museums", "Coffee", "City walks"],
      share_bio: true,
      share_city: false,
      share_pronouns: true,
      share_interests: true,
      share_email: false,
      share_avatar: true,
      joined_at: "2026-12-03T00:00:00Z",
      adult_confirmed_at: "2026-12-03T00:00:00Z",
      rules_version: 1,
    },
    contacts: [],
    message_requests: [],
    blocks: [],
  };
  const scenario = (await searchParams)?.scenario;
  if (scenario === "returning") {
    preview.profile_complete = false;
    preview.profile.social_version = 0;
    preview.profile.interests = [];
  }
  if (scenario === "new") {
    preview.profile_complete = false;
    preview.profile = { user_id: "design-preview", social_version: 0 };
  }
  const samplePeople = [
    {user_id:"preview-fox",alias:"AtlasFox",bio:"Art, coffee and new city walks. Happy to trade favourite places.",discovery_city:"Barcelona",shared_pronouns:"they/them",interests:["Live music","Museums","Coffee"],relationship:"none",ambassador_roles:["city"],ambassador_scopes:[{role:"city",city:"barcelona"}]},
    {user_id:"preview-luna",alias:"Luna",bio:"Small music venues, independent bookshops and good food.",discovery_city:"",shared_pronouns:"she/her",interests:["Books","Food"],relationship:"pending_received"},
    {user_id:"preview-river",alias:"River",bio:"Always up for a gallery recommendation.",discovery_city:"Copenhagen",shared_pronouns:"they/them",interests:["Art","Travel"],relationship:"friend"},
    {user_id:"preview-milo",alias:"Milo",bio:"Ask me about our club nights.",relationship:"none",ambassador_roles:["venue"],ambassador_scopes:[{role:"venue",city:"malmo",venue_name:"Demo venue"}]},
    {user_id:"preview-admin",alias:"Admin",relationship:"none",is_support:true},
    {user_id:"preview-editorial",alias:"Queer Atlas Editorials",relationship:"none",is_support:true},
  ];
  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_90%_0%,#302043_0%,transparent_45%),linear-gradient(160deg,#131626,#0d0e18_70%)] px-4 py-8 pb-28 text-white sm:px-6">
      <div className="mx-auto max-w-5xl">
        <p className="mb-4 text-xs text-amber-200">Design preview · synthetic data · changes are not saved</p>
        <MemberPrivacySettings key={scenario || "complete"} previewState={preview} />
        <div className="mt-12"><PrivateMemberDirectory previewState={preview} previewRows={samplePeople} /></div>
        <div className="mt-12"><PrivateMemberProfile previewState={preview} previewProfile={samplePeople[0]} /></div>
      </div>
    </main>
  );
}
