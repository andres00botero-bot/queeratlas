import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "../node_modules/.cache/privacy-test-runtime/package/dist/index.js";
import {canEditVoiceGuide,voiceGuideFields,mapVoiceGuideRow,voiceGuidePath} from "../src/lib/voiceGuides.js";
import {voiceGuideCopy} from "../src/lib/i18n/voiceGuides.js";
const db=new PGlite();
const owner="00000000-0000-4000-8000-000000000001",other="00000000-0000-4000-8000-000000000002",admin="00000000-0000-4000-8000-000000000003";
const signIn=async id=>{await db.exec("set role authenticated");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);};
try{
  await db.exec(`
    create role anon;create role authenticated;create role service_role;
    create schema auth;
    grant usage on schema auth to anon,authenticated,service_role;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create function qa_is_admin() returns boolean language sql stable as $$ select auth.uid()='${admin}'::uuid $$;
    create function qa_city_slug(value text) returns text language sql immutable as $$ select replace(lower(btrim(value)),' ','_') $$;
    create table places(id bigint primary key,city text,seo_quality_status text);
    create table qa_world_news(id text primary key,title text,city text,created_by uuid,source_name text,date date,summary text,why_it_matters text);
    create table qa_content_submissions(id uuid primary key default gen_random_uuid(),entity_type text,action_type text,status text default 'pending',submitted_by uuid,reviewed_by uuid,reviewed_at timestamptz,created_at timestamptz default now(),payload jsonb);
    grant select on places,qa_world_news to anon,authenticated;
    grant insert,update,delete on qa_world_news,qa_content_submissions to authenticated;
    grant select on qa_content_submissions to authenticated;
    alter table qa_world_news enable row level security;
    create policy published on qa_world_news for select using(true);
    create policy legacy_insert on qa_world_news for insert to authenticated with check(coalesce(created_by,auth.uid())=auth.uid());
    create policy legacy_update on qa_world_news for update to authenticated using(coalesce(created_by,auth.uid())=auth.uid()) with check(coalesce(created_by,auth.uid())=auth.uid());
    create policy legacy_delete on qa_world_news for delete to authenticated using(coalesce(created_by,auth.uid())=auth.uid());
    alter table qa_content_submissions enable row level security;
    create policy own_submit on qa_content_submissions for insert to authenticated with check(submitted_by=auth.uid());
    create policy own_read on qa_content_submissions for select to authenticated using(submitted_by=auth.uid() or qa_is_admin());
    insert into places values(84,'berlin',null),(85,'copenhagen',null),(86,'berlin','hold');
    insert into qa_world_news values('member-guide-old','Original guide','berlin',null,'Alias | Member guide','2026-01-01','Summary','Body');
    insert into qa_content_submissions(entity_type,action_type,status,submitted_by,reviewed_by,payload) values
      ('community_guide','create','approved','${owner}','${admin}','{"id":"member-guide-old","focus":"Local nights"}');
  `);
  const migration=await readFile(new URL('../supabase/voices-venue-guides-v1.sql',import.meta.url),'utf8');
  await db.exec(migration);await db.exec(migration);
  const original=(await db.query("select * from qa_world_news where id='member-guide-old'")).rows[0];
  assert.equal(original.created_by,owner);assert.equal(original.guide_focus,"Local nights");assert.equal(original.title,"Original guide");
  await db.exec('set role anon');assert.equal((await db.query("select title from qa_world_news")).rows.length,1);
  await signIn(owner);assert.equal((await db.query("select title from qa_world_news")).rows.length,1,"The write gate must not hide published guides from signed-in readers");
  assert.equal((await db.query("update qa_world_news set title='Bypass moderation' where id='member-guide-old' returning id")).rows.length,0);
  assert.equal((await db.query("delete from qa_world_news where id='member-guide-old' returning id")).rows.length,0);
  await assert.rejects(db.query("insert into qa_world_news(id,title,created_by,source_name) values('member-guide-bypass','Unreviewed',$1,'Member guide')",[owner]),{code:"42501"});
  await db.query("insert into qa_content_submissions(entity_type,action_type,submitted_by,payload) values('community_guide','update',$1,'{\"id\":\"member-guide-old\"}')",[owner]);
  await assert.rejects(db.query("insert into qa_content_submissions(entity_type,action_type,status,submitted_by,payload) values('community_guide','update','approved',$1,'{\"id\":\"member-guide-old\"}')",[owner]),{code:"42501"});
  await signIn(other);
  await assert.rejects(db.query("insert into qa_content_submissions(entity_type,action_type,submitted_by,payload) values('community_guide','update',$1,'{\"id\":\"member-guide-old\"}')",[other]),{code:"42501"});
  await signIn(admin);
  await db.exec("update qa_world_news set title='Reviewed edit',voice_venue_id=84 where id='member-guide-old'");
  assert.equal((await db.query("select voice_venue_id from qa_world_news")).rows[0].voice_venue_id,84);
  await assert.rejects(db.exec("update qa_world_news set voice_venue_id=85 where id='member-guide-old'"),{code:"23514"});
  await assert.rejects(db.exec("update qa_world_news set voice_venue_id=86 where id='member-guide-old'"),{code:"23514"});
  await db.exec("update qa_world_news set voice_venue_id=null where id='member-guide-old'");
  assert.equal((await db.query("select created_by from qa_world_news")).rows[0].created_by,owner);
  await db.exec("reset role; update qa_world_news set voice_venue_id=84 where id='member-guide-old'; delete from places where id=84");
  assert.equal((await db.query("select voice_venue_id from qa_world_news")).rows[0].voice_venue_id,null,"Venue deletion must unlink without deleting the guide");
  const mapped=mapVoiceGuideRow(original);
  assert.equal(canEditVoiceGuide(mapped,owner),true);assert.equal(canEditVoiceGuide(mapped,other),false);assert.equal(canEditVoiceGuide(mapped,admin,true),true);assert.equal(canEditVoiceGuide(mapped,null,true),false);
  assert.ok(voiceGuidePath(mapped.id).includes('guide=member-guide-old'));
  const fields=voiceGuideFields({title:' Guide ',city:'berlin',focus:'Local nights',summary:'Summary',content:'Line one\n\nLine two',venueId:null});
  assert.equal(fields.why_it_matters,'Line one\n\nLine two');assert.equal(fields.voice_venue_id,null);
  assert.throws(()=>voiceGuideFields({title:'Missing body'}));
  for(const locale of ['en','es','fr','de','pt'])for(const value of Object.values(voiceGuideCopy(locale)))assert.ok(value);
  let publisher=await readFile(new URL('../src/lib/contentSubmissions.js',import.meta.url),'utf8');
  publisher=publisher.replace('import { supabase } from "@/lib/supabase";','const supabase = null;')+'\nexport { buildCommunityVoiceNewsRow };';
  const {buildCommunityVoiceNewsRow,publishContentSubmission}=await import(`data:text/javascript;base64,${Buffer.from(publisher).toString('base64')}`);
  const published=buildCommunityVoiceNewsRow({id:'submission',entity_type:'community_guide',submitted_by:owner,payload:{id:'member-guide-new',focus:'Local nights',voice_venue_id:85,content:'Full body'}});
  assert.equal(published.created_by,owner);assert.equal(published.voice_venue_id,85);assert.equal(published.guide_focus,'Local nights');assert.equal(published.why_it_matters,'Full body');
  let publishedUpdate=null,statusUpdate=null;
  const approvalClient={from(table){let values;return {
    select(){return this;},eq(){return this;},update(value){values=value;return this;},
    async maybeSingle(){return {data:{id:'member-guide-old',created_by:owner,source_name:'Original alias | Member guide',date:'2026-01-01',category:'culture_tip'},error:null};},
    async single(){if(table==='qa_world_news')publishedUpdate=values;else statusUpdate=values;return {data:{id:'member-guide-old',...values},error:null};},
    insert(){throw Error('An approved guide update must update, not create a duplicate');},
  };}};
  const submission={id:'submission',entity_type:'community_guide',action_type:'update',submitted_by:owner,payload:{id:'member-guide-old',title:'Approved changes',city:'berlin',focus:'Local nights',summary:'Edited summary',content:'Edited body',voice_venue_id:85}};
  const approved=await publishContentSubmission({submission,reviewer:{id:admin},client:approvalClient});
  assert.equal(approved.error,null);assert.equal(publishedUpdate.created_by,owner);assert.equal(publishedUpdate.voice_venue_id,85);
  assert.equal(publishedUpdate.date,'2026-01-01');assert.equal(publishedUpdate.source_name,'Original alias | Member guide');assert.equal(statusUpdate.status,'approved');
  publishedUpdate=null;
  assert.ok((await publishContentSubmission({submission:{...submission,submitted_by:other},client:approvalClient})).error);
  assert.equal(publishedUpdate,null,'An update from a different author must not be published');
  console.log('Voices guides passed: real idempotent migration, owner backfill, anon/member/admin RLS, moderation bypass prevention, author update scope, venue city/publication validation, unlink/FK deletion, localized copy and publication metadata.');
}catch(error){console.error("Voice guide test failed:",error.code||"assertion",error.message);process.exitCode=1;}finally{await db.close();}
