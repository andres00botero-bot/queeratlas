import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "../node_modules/.cache/privacy-test-runtime/package/dist/index.js";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const moduleFrom = source => import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const db = new PGlite();
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table places(id bigint primary key,city text,name text,type text,seo_indexable boolean,seo_quality_status text);
    create table services(id bigint primary key,city text,name text);
    create table reviews(id bigint primary key,place_id bigint,rating double precision,comment text,visible boolean);
    grant select on places,services,reviews to anon,authenticated,service_role;
    alter table places enable row level security;
    create policy published on places for select using(seo_quality_status is distinct from 'hold');
    alter table reviews enable row level security;
    create policy visible on reviews for select using(visible);
    insert into places values(1,'copenhagen','DAS','club',true,null),(2,'copenhagen',' DAS ','club',true,null),
      (3,'copenhagen','Held','bar',true,'hold'),(4,'berlin','Noindex','hotel',false,null),
      (5,'berlin','Public','bar',true,null);
    insert into services values(1,'copenhagen','Service'),(2,'berlin','Service');
    insert into reviews select i,1,case when i<=1000 then 5 else 1 end,'PRIVATE TEXT',true from generate_series(1,1501) i;
    insert into reviews values(2000,1,3,'HIDDEN',false),(2001,1,0,'INVALID',true),(2002,1,'Infinity','INVALID',true),
      (2003,1,'NaN','INVALID',true),(2004,5,4,'PRIVATE TEXT',true);
  `);
  const migration = await read("supabase/usage-read-aggregates-v1.sql");
  await db.exec(migration); await db.exec(migration);
  await db.exec("set role anon");
  const stats = (await db.query("select * from qa_review_stats_v1($1::bigint[])", [[1,5]])).rows;
  assert.equal(Number(stats[0].review_count),1501);
  assert.equal(stats[0].rating_total,5501);
  assert.equal(Number(stats[1].review_count),1);
  assert.ok(!JSON.stringify(stats).includes("PRIVATE"));
  assert.deepEqual((await db.query("select * from qa_review_stats_v1('{}')")).rows,[]);
  await assert.rejects(db.query("select * from qa_review_stats_v1($1::bigint[])",[Array(1001).fill(1)]),{code:"22023"});
  const counts = (await db.query("select * from qa_city_place_counts_v1() order by city")).rows;
  assert.deepEqual(counts.map(row=>[row.city,Number(row.venues),Number(row.services)]),[["berlin",1,1],["copenhagen",1,1]]);
  const funcs = (await db.query("select prosecdef,proconfig from pg_proc where proname in ('qa_review_stats_v1','qa_city_place_counts_v1')")).rows;
  assert.ok(funcs.every(row=>!row.prosecdef && row.proconfig.includes('search_path=""')));
  await db.exec("set role authenticated");
  assert.equal(Number((await db.query("select * from qa_review_stats_v1('{1}')")).rows[0].review_count),1501);

  let source = await read("src/lib/placesDataApi.js");
  source = source.replace('import { supabase } from "./supabase";', "const supabase = null;")
    .replace('import { shouldFallbackFromPlacesWithStats } from "./supabaseErrorGuards";', "const shouldFallbackFromPlacesWithStats = () => false;");
  const {fetchReviewStatsByPlaceId} = await moduleFrom(source);
  let calls=0;
  const aggregateClient={rpc:async(name,args)=>{
    calls++;
    assert.equal(name,"qa_review_stats_v1");
    return {data:(await db.query("select * from qa_review_stats_v1($1::bigint[])",[args.place_ids])).rows,error:null};
  },from(){throw Error("Must not download review rows after aggregate success");}};
  const map=await fetchReviewStatsByPlaceId(aggregateClient,Array.from({length:1001},(_,i)=>i+1));
  assert.equal(calls,2); assert.equal(map.get("1").count,1501); assert.equal(map.get("5").total,4);
  await assert.rejects(fetchReviewStatsByPlaceId({rpc:async()=>({error:{code:"57014"}}),from(){throw Error("No timeout fallback scan");}},[1]),error=>error.code==="57014");
} finally { await db.close(); }

// Execute the real loader with a deterministic Data Cache/SDK fixture. Cache
// invalidation, failure retry, pagination, public identity and intel roundtrip
// are behavioral checks rather than assertions about source spelling.
let reads=0, creates=0, fail=false, version=1;
const store=new Map();
const unstable_cache=(load,keys,options)=>{
  assert.equal(options.revalidate,60);
  assert.ok(options.tags.includes("qa-public-events") || options.tags.includes("qa-public-places"));
  return async(...args)=>{
    const key=JSON.stringify([keys,args]);
    if(store.has(key)) return store.get(key);
    const value=await load(...args); store.set(key,value); return value;
  };
};
const sourceRows=Array.from({length:1001},(_,i)=>({id:i+1,name:`Event ${i}`,date:"2099-01-01",event_intel:{queue_wait:"All intelligence retained",source_excerpt:"x".repeat(6000)}}));
const createClient=(url,key,options)=>{
  creates++; assert.equal(options.auth.persistSession,false);assert.equal(options.auth.autoRefreshToken,false);
  assert.equal(options.auth.detectSessionInUrl,false);assert.equal(typeof options.global.fetch,"function");
  return {from(table){assert.ok(["events","global_events"].includes(table));let from,to;return {
    select(){return this;},order(){return this;},range(a,b){from=a;to=b;return this;},
    async abortSignal(){reads++;return fail?{error:{code:"57014"}}:{data:sourceRows.slice(from,to+1).map(row=>({...row,version})),error:null};}
  };}};
};
let source=await read("src/lib/server/publicEventCatalog.js");
source=source.replace('import "server-only";','')
  .replace('import { unstable_cache } from "next/cache";','const unstable_cache = globalThis.__usageFixture.unstable_cache;')
  .replace('import { createClient } from "@supabase/supabase-js";','const createClient = globalThis.__usageFixture.createClient;');
globalThis.__usageFixture={unstable_cache,createClient};
const {fetchCachedEventRows}=await moduleFrom(source);
const [a,b]=await Promise.all([fetchCachedEventRows(),fetchCachedEventRows()]);
assert.equal(reads,2); assert.equal(creates,1); assert.equal(a.data.length,1001); assert.deepEqual(a.data,b.data);
assert.deepEqual(a.data[0].event_intel,sourceRows[0].event_intel);
assert.ok(Buffer.byteLength(JSON.stringify(sourceRows))>2*1024*1024);
assert.ok([...store.values()].every(value=>Buffer.byteLength(JSON.stringify(value))<2*1024*1024));
await fetchCachedEventRows();assert.equal(reads,2,"Warm requests must not touch Supabase");
const tail=sourceRows.splice(912);
store.clear();
const beforeSmall=reads;
assert.equal((await fetchCachedEventRows()).data.length,912);
assert.equal(reads-beforeSmall,1,"The current 912-event catalogue must require one DB read, not five");
sourceRows.push(...tail);
store.clear();version=2;
assert.equal((await fetchCachedEventRows()).data[0].version,2,"Invalidation must expose new data");
store.clear();fail=true;
assert.ok((await fetchCachedEventRows()).error);assert.equal(store.size,0,"Failure must not be cached");
fail=false;assert.equal((await fetchCachedEventRows()).data.length,1001);
await assert.rejects(fetchCachedEventRows("member_profiles"),/Invalid event/);
let today="2099-01-01";
globalThis.__usageFixture.calendar={
  fetchCachedEventRows, PUBLIC_EVENTS_CACHE_TAG:"qa-public-events",
  mergeSeedEventsAsync:async rows=>rows,
  normalizeEventRange:row=>row,
  mapGlobalEventRow:row=>row,
  isUpcomingPublicEvent:row=>row.date>=today,
};
let calendar=await read("src/lib/publicEventData.js");
calendar=calendar.replace(/^import "server-only";\r?\n/gm,'')
  .replace(/^import \{ ([^}]+) \} from [^;]+;/gm,(_,names)=>`const { ${names} } = globalThis.__usageFixture.calendar;`);
const {fetchPublicEventData}=await moduleFrom(calendar);
assert.equal((await fetchPublicEventData()).events.length,1001);
const readsBeforeMidnight=reads;
today="2099-01-02";
assert.equal((await fetchPublicEventData()).events.length,0,"Date filtering must run again over warm source rows");
assert.equal(reads,readsBeforeMidnight,"Midnight filtering must not refetch the catalogue");
let placeReads=0,placeFailure=false;
const intel={desk_service:"Late arrival desk",queue_wait:"Short queue",source_excerpt:"complete retained evidence"};
globalThis.__usageFixture.places={unstable_cache,publicReadClient:()=>({}),fetchPlacesForAtlas:async ({filters})=>{
  placeReads++;
  return {data:[{id:filters.id||1,city:filters.city,venue_intel:intel}],error:null,statsError:placeFailure?{code:"57014"}:null};
}};
let placesSource=await read("src/lib/server/publicPlaceData.js");
placesSource=placesSource.replace('import "server-only";','')
  .replace(/^import \{ ([^}]+) \} from "(?:next\/cache|\.\/publicEventCatalog|@\/lib\/placesDataApi)";/gm,(_,names)=>`const { ${names} } = globalThis.__usageFixture.places;`);
const {fetchPublicPlaces}=await moduleFrom(placesSource);
const placePair = await Promise.all([fetchPublicPlaces({filters:{city:"berlin",id:1}}),fetchPublicPlaces({filters:{city:"berlin",id:1}})]);
assert.deepEqual(placePair[0].data[0].venue_intel,intel);
assert.deepEqual(placePair[0],placePair[1]);
assert.equal(placeReads,1,"Concurrent venue reads must share one cold load");
await fetchPublicPlaces({filters:{city:"berlin",id:1}});assert.equal(placeReads,1);
await fetchPublicPlaces({filters:{city:"madrid",id:1}});assert.equal(placeReads,2,"Different cities cannot share a snapshot");
store.clear();placeFailure=true;
assert.ok((await fetchPublicPlaces({filters:{city:"berlin"}})).statsError);
assert.equal(store.size,0,"A failed rating load must not become a complete cached venue snapshot");
placeFailure=false;
assert.equal((await fetchPublicPlaces({filters:{city:"berlin"}})).statsError,null);
await assert.rejects(fetchPublicPlaces(),/must be scoped/);
delete globalThis.__usageFixture;
console.log("Usage read optimization passed: real SQL/RLS/roles, 1501 reviews, bounded aggregates, deduped counts, public-only cache, concurrent/warm loads, >2MB intel roundtrip, invalidation and uncached failure recovery.");
