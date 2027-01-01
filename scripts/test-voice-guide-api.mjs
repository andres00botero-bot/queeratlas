import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {isVoiceGuide,voiceGuideFields} from "../src/lib/voiceGuides.js";
let context=null,admin=false,venueCity="berlin",queued=null,saved=null;
const guide={id:"member-guide-test",created_by:"owner",source_name:"Alias | Member guide",city:"berlin",voice_venue_id:null};
const client={rpc:async()=>({data:admin,error:null}),from(table){let values;return {
  select(){return this;},eq(){return this;},update(value){values=value;return this;},
  async maybeSingle(){return {data:table==="places"?{id:84,city:venueCity}:guide,error:null};},
  async single(){saved=values;return {data:{...guide,...values},error:null};},
};}};
let limit,venueFilter;
const fixture={
  isVoiceGuide,voiceGuideFields,NextResponse:{json:(body,options)=>({body,...options})},revalidateTag:()=>{},
  getAuthenticatedRequestContext:async()=>context,
  createContentSubmission:async value=>{queued=value;return {data:{id:"submission"},error:null};},
  publicReadClient:()=>({from(table){assert.equal(table,"qa_world_news");return {
    select(fields){assert.ok(!fields.includes("email"));return this;},like(field,value){assert.equal(field,"id");assert.equal(value,"member-guide-%");return this;},
    eq(field,value){if(field==="voice_venue_id")venueFilter=value;return this;},order(){return this;},limit(value){limit=value;return this;},
    async abortSignal(){return {data:[guide],error:null};},
  };}}),
};
let source=await readFile(new URL('../src/app/api/voices/guides/route.js',import.meta.url),'utf8');
source=source.replace(/^import \{ ([^}]+) \} from [^;]+;/gm,(_,names)=>`const { ${names} } = globalThis.__voiceApiFixture;`);
globalThis.__voiceApiFixture=fixture;
const request=body=>({headers:new Headers(),json:async()=>body});
const body={id:guide.id,title:"Edited",city:"berlin",focus:"Nightlife",summary:"Summary",content:"Full content",venueId:84,created_by:"attacker"};
try{
  const {GET,PATCH}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  assert.equal((await PATCH(request(body))).status,401);
  context={client,user:{id:"other",email:"private@example.invalid"}};
  assert.equal((await PATCH(request(body))).status,403);assert.equal(saved,null);assert.equal(queued,null);
  context={client,user:{id:"owner",email:"private@example.invalid"}};
  const pending=await PATCH(request(body));assert.equal(pending.status,200);assert.equal(pending.body.pending,true);
  assert.equal(saved,null);assert.equal(queued.actionType,"update");assert.equal(queued.user.id,"owner");assert.equal(queued.payload.voice_venue_id,"84");
  admin=true;context={client,user:{id:"admin"}};
  const direct=await PATCH(request(body));assert.equal(direct.status,200);assert.equal(direct.body.pending,false);
  assert.equal(saved.title,"Edited");assert.equal(saved.created_by,undefined,"Request body must not change guide ownership");
  saved=null;venueCity="copenhagen";
  assert.equal((await PATCH(request(body))).status,400);assert.equal(saved,null);
  assert.equal((await PATCH(request({...body,venueId:null}))).status,200);assert.equal(saved.voice_venue_id,null);
  assert.equal((await GET({url:'https://example.invalid/api/voices/guides?venueId=84'})).status,200);
  assert.equal(limit,3);assert.equal(venueFilter,"84");
  assert.equal((await GET({url:'https://example.invalid/api/voices/guides?guideId=member-guide-test'})).status,200);assert.equal(limit,1);
  assert.equal((await GET({url:'https://example.invalid/api/voices/guides?venueId=84&guideId=bad'})).status,400);
  console.log('Voice API passed: anonymous/other/owner/admin access, moderation versus direct save, ownership whitelist, venue validation/unlink and bounded public reads.');
}finally{delete globalThis.__voiceApiFixture;}
