import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "../node_modules/.cache/privacy-test-runtime/package/dist/index.js";

const db = new PGlite();
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create function qa_city_slug(value text) returns text language sql immutable strict as $$
      select trim(both '_' from regexp_replace(lower(btrim(value)), '[^a-z0-9]+', '_', 'g')) $$;
    create table places(id bigint primary key,name text,city text,type text,vibe text,description text,location text,
      venue_intel jsonb,seo_indexable boolean default true,seo_quality_status text);
    create table services(id bigint primary key,name text,city text,seo_indexable boolean default true,seo_quality_status text);
    create table reviews(id bigint primary key,place_id bigint,rating real,comment text);
    create table events(id bigint primary key,name text,city text,date text,start_date date,end_date date,event_status text,seo_quality_status text);
    create table global_events(id bigint primary key,name text,date date,start_date date,end_date date,event_status text);
    create table qa_world_news(id bigint primary key,title text,city text,summary text,date date,created_at timestamptz,created_by text);
    insert into places(id,name,city,type,venue_intel) select i,'Venue '||i,'copenhagen','bar',
      '{"queue_wait":"Arrive early before the main crowd.","best_nights":"Fridays and Saturdays after midnight.","crowd_mix":"Queer locals and visitors sharing the floor."}'::jsonb from generate_series(1,2001) i;
    insert into places(id,name,city,seo_quality_status) values(3000,'Held venue','copenhagen','hold');
    insert into places(id,name,city,seo_indexable) values(3001,'Published noindex','berlin',false);
    insert into services(id,name,city) select i,'Service '||i,'copenhagen' from generate_series(1,1001) i;
    insert into services values(2000,'Rejected service','copenhagen',true,'rejected');
    insert into reviews select i,1,5,'PRIVATE REVIEW TEXT MUST NOT LEAVE DB' from generate_series(1,1501) i;
    insert into events(id,name,city,date,start_date,end_date,event_status) select i,'Event '||i,'copenhagen','2099-01-15','2099-01-15','2099-01-15','scheduled' from generate_series(1,1201) i;
    insert into events values(2000,'Cancelled','copenhagen','2099-01-15',null,null,'cancelled',null),
      (2001,'Held event','copenhagen','2099-01-15',null,null,'scheduled','hold'),
      (2002,'Old DB override','copenhagen','2001-01-01',null,null,'scheduled',null);
    insert into global_events values(1,'World event','2099-01-15',null,null,'scheduled');
    insert into qa_world_news select i,'News '||i,'Paris','Summary','2099-01-15',now()+i*interval '1 minute','PRIVATE AUTHOR' from generate_series(1,10) i;
    insert into qa_world_news values(11,'Global fallback','Global','Summary','2099-01-15',now(),'PRIVATE AUTHOR');
    grant select on places,services,reviews,events,global_events,qa_world_news to anon,authenticated,service_role;
    alter table places enable row level security;
    create policy published on places for select using(seo_quality_status is distinct from 'hold');
    alter table reviews enable row level security;
    create policy public_reviews on reviews for select using(true);
  `);
  const migration = await readFile(new URL("../supabase/home-summary-v1.sql", import.meta.url), "utf8");
  await db.exec(migration); await db.exec(migration);
  const optimized = await readFile(new URL("../supabase/home-summary-v2.sql", import.meta.url), "utf8");
  await db.exec(optimized); await db.exec(optimized);
  await db.exec("set role anon");
  const seeds = [
    { id: "seed-new",name: "New seed",city: "berlin",date: "2099-01-15",end_date: "2099-01-16",event_status: "scheduled" },
    { id: "seed-duplicate",name: "Event 1",city: "copenhagen",date: "2099-01-15",end_date: "2099-01-15",event_status: "scheduled" },
    { id: "seed-old",name: "Old DB override",city: "copenhagen",date: "2099-01-15",end_date: "2099-01-15",event_status: "scheduled" },
  ];
  const snapshot = (await db.query("select qa_home_summary_v1($1::jsonb) summary", [JSON.stringify(seeds)])).rows[0].summary;
  assert.equal(snapshot.eventCount, 1203);
  assert.equal(snapshot.localUpdates.copenhagen.events.length, 2);
  assert.equal(snapshot.localUpdates.copenhagen.eventCount, 1201);
  assert.equal(snapshot.localUpdates.copenhagen.venueCount, 2001);
  assert.equal(snapshot.localUpdates.copenhagen.venue.id, 1);
  assert.equal(snapshot.localUpdates.berlin.venue.id, 3001);
  assert.equal(snapshot.localUpdates.berlin.events[0].id, "seed-new");
  assert.equal(snapshot.localUpdates.global.events[0].id, "global-1");
  assert.equal(snapshot.featuredCandidates.length, 16);
  assert.equal(snapshot.featuredCandidates.find(p => p.id === 1).review_count, 1501);
  assert.equal(snapshot.worldNews.length, 4);
  assert.ok(snapshot.worldNews.some(article => article.city === "Global"));
  assert.equal(snapshot.citySignals[0].reviews, 1501);
  assert.ok(Buffer.byteLength(JSON.stringify(snapshot)) < 30000);
  assert.ok(!JSON.stringify(snapshot).includes("PRIVATE"));
  const counts = (await db.query("select * from qa_atlas_inventory_counts_v1()")).rows;
  assert.equal(Number(counts.find(row => row.city === "copenhagen").venues), 2001);
  assert.equal(Number(counts.find(row => row.city === "copenhagen").services), 1001);
  assert.ok(!counts.some(row => row.city === "berlin"));
  assert.equal((await db.query("select qa_home_seed_key_v1('Øresund · Café') as key")).rows[0].key, "oresund cafe");
  await assert.rejects(db.query("select qa_home_summary_v1('{}'::jsonb)"), { code: "22023" });
  console.log("Home summary DB passed: real idempotent SQL, RLS/invoker, 3000+ inventory rows, 1501 reviews, bounded payload, local/global news, seeds, status filters and aggregate counts.");
} finally { await db.close(); }
