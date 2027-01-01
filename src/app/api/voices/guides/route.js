import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { getAuthenticatedRequestContext } from "@/lib/telemetry/serverSupabase";
import { publicReadClient } from "@/lib/server/publicEventCatalog";
import { createContentSubmission } from "@/lib/contentSubmissions";
import { isVoiceGuide, voiceGuideFields } from "@/lib/voiceGuides";

export const dynamic = "force-dynamic";
const fields="id,title,city,summary,why_it_matters,source_name,date,created_at,updated_at,created_by,guide_focus,voice_venue_id";
const reply=(body,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});

export async function GET(request) {
  const params=new URL(request.url).searchParams;
  const venueId=params.get("venueId"),guideId=params.get("guideId");
  if (guideId ? !/^member-guide-[\w-]{1,160}$/.test(guideId) : !venueId || !/^[1-9]\d{0,15}$/.test(venueId)) return reply({error:"invalid-request"},400);
  let query=publicReadClient().from("qa_world_news").select(guideId?fields:"id,title,source_name,date,voice_venue_id").like("id","member-guide-%");
  query=guideId?query.eq("id",guideId).limit(1):query.eq("voice_venue_id",venueId).order("date",{ascending:false}).limit(3);
  const {data,error}=await query.abortSignal(AbortSignal.timeout(6000));
  return error?reply({error:"Guides unavailable"},503):reply({guides:data||[]});
}

export async function PATCH(request) {
  if(Number(request.headers.get("content-length"))>150000)return reply({error:"Guide is too long."},413);
  const context=await getAuthenticatedRequestContext(request);
  if(!context)return reply({error:"Please sign in again."},401);
  const body=await request.json().catch(()=>null);
  if(!body || !isVoiceGuide(body) || String(body.id).length>180)return reply({error:"Invalid guide."},400);
  let values;
  try { values=voiceGuideFields(body); } catch(error) { return reply({error:error.message},400); }
  const {client,user}=context;
  const [{data:guide,error},{data:isAdmin,error:adminError}]=await Promise.all([
    client.from("qa_world_news").select("id,created_by,source_name,city,voice_venue_id").eq("id",body.id).maybeSingle(),
    client.rpc("qa_is_admin"),
  ]);
  if(error||adminError)return reply({error:"Could not verify access."},503);
  if(!guide)return reply({error:"Guide not found."},404);
  if(!isAdmin&&String(guide.created_by)!==user.id)return reply({error:"Only the author or admin can edit this guide."},403);
  if(values.voice_venue_id){
    const {data:venue,error:venueError}=await client.from("places").select("id,city,seo_quality_status").eq("id",values.voice_venue_id).maybeSingle();
    const key=value=>String(value||"").toLowerCase().trim().replace(/[-\s]+/g,"_");
    if(venueError)return reply({error:"Could not check the venue. Try again."},503);
    if(!venue||key(venue.city)!==key(values.city)||["hold","draft","rejected","blocked","not_published"].includes(venue.seo_quality_status))return reply({error:"Choose a published venue in the guide city."},400);
  }
  if(isAdmin){
    const saved=await client.from("qa_world_news").update(values).eq("id",guide.id).select(fields).single();
    if(saved.error)return reply({error:"Could not save the guide."},503);
    for(const tag of ["qa-world-news","qa-home-data"])revalidateTag(tag,{expire:0});
    return reply({guide:saved.data,pending:false});
  }
  const saved=await createContentSubmission({entityType:"community_guide",actionType:"update",city:values.city,title:values.title,
    payload:{id:guide.id,title:values.title,city:values.city,focus:values.guide_focus,summary:values.summary,
      content:values.why_it_matters,voice_venue_id:values.voice_venue_id,source_name:guide.source_name},
    user:{id:user.id,email:user.email,memberName:String(guide.source_name||"Member").split("|")[0].trim()},client});
  return saved.error?reply({error:"Could not submit changes for review."},503):reply({pending:true});
}
