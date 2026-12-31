import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createPendingLoad } from "../src/lib/pendingLoad.js";
import { buildServiceIntelFallback } from "../src/lib/intelFallbacks.js";
import { normalizeRegistryCity, normalizeRegistrySlug } from "../src/lib/cityRegistryShared.js";
import { shouldRefreshCityPlaces as placeRefresh, shouldRefreshCityReviews as reviewRefresh } from "../src/lib/cityRealtimeRefresh.js";
import { isPublishedHotel, evaluateVenueSeoQuality, excludeDuplicateEntityCopy } from "../src/lib/seo/entityIndexing.js";

const read = path => readFile(new URL(`../${path}`,import.meta.url),"utf8");
const moduleFrom = source => import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const fixture = {supabase:{},isMissingVibeTagsColumnError:()=>false,buildServiceIntelFallback};
const inject = source => source.replace(/^import "server-only";\r?\n/gm,"")
  .replace(/^import \{ ([^}]+) \} from "(?!node:)[^;]+;/gm,(_,names)=>`const { ${names} } = globalThis.__cityReadFixture;`);
globalThis.__cityReadFixture=fixture;
try {
  const serviceApi=await moduleFrom(inject(await read("src/lib/servicesDataApi.js")));
  const evidence="Complete source evidence ".repeat(50);
  const intel={booking_lead_time:evidence,source_excerpt:evidence,updated_at:"2026-12-01T00:00:00Z"};
  const rows=Array.from({length:1001},(_,i)=>({id:i+1,name:`Service ${i}`,city:"copenhagen",service_intel:intel}));
  let queries=0,failPage=-1;
  const client={from(table){assert.equal(table,"services");let city;return {
    select(){return this;},eq(column,value){assert.equal(column,"city");city=value;return this;},
    order(column){assert.equal(column,"id");return this;},
    async range(from,to){queries++;assert.ok(city,"Do not download services from every city");
      return from===failPage?{error:{code:"57014"},data:[]}:{data:rows.filter(row=>row.city===city).slice(from,to+1),error:null};}
  };}};
  const raw=await serviceApi.fetchServicesForCity({city:"copenhagen",client,select:"*",normalize:false});
  assert.equal(queries,2);assert.equal(raw.data.length,1001);assert.deepEqual(raw.data[0].service_intel,intel);
  assert.equal((await serviceApi.fetchServicesForCity({city:"berlin",client})).data.length,0);
  assert.deepEqual((await serviceApi.fetchServicesForCity({city:"copenhagen",client})).data[0].service_intel,
    serviceApi.normalizeServiceRows([rows[0]])[0].service_intel,"Existing client fallback behavior must remain identical");
  failPage=1000;
  const partial=await serviceApi.fetchServicesForCity({city:"copenhagen",client,normalize:false});
  assert.equal(partial.data.length,1000);assert.equal(partial.error.code,"57014");
  failPage=-1;
  await assert.rejects(serviceApi.fetchServicesForCity({client}),/city is required/);

  const cache=new Map();let cacheLoads=0;
  fixture.unstable_cache=(load,keys,options)=>async(...args)=>{
    assert.equal(options.revalidate,60);
    const key=JSON.stringify([keys,args]);
    if(cache.has(key))return cache.get(key);
    cacheLoads++;const value=await load(...args);cache.set(key,value);return value;
  };
  Object.assign(fixture,{publicReadClient:()=>client,...serviceApi});
  const services=await moduleFrom(inject(await read("src/lib/server/publicServiceData.js")));
  const before=queries;
  const [first,second]=await Promise.all([
    services.fetchPublicServices({city:"copenhagen",raw:true}),services.fetchPublicServices({city:"copenhagen",raw:true}),
  ]);
  assert.equal(queries-before,2,"Concurrent SEO and detail reads must share one paginated city load");
  assert.deepEqual(first,second);assert.deepEqual(first.data[0].service_intel,intel,"Raw detail cache must not truncate intelligence or evidence");
  assert.deepEqual((await services.fetchPublicServices({city:"copenhagen"})).data[0].service_intel,
    serviceApi.normalizeServiceRows([rows[0]])[0].service_intel);
  assert.equal(queries-before,2,"A warm call must not read Supabase");
  cache.clear();failPage=1000;
  assert.ok((await services.fetchPublicServices({city:"copenhagen"})).error);assert.equal(cache.size,0);
  failPage=-1;assert.equal((await services.fetchPublicServices({city:"copenhagen",raw:true})).data.length,1001);

  let registryReads=0,registryFailure=false;
  Object.assign(fixture,{createPendingLoad,normalizeRegistryCity,normalizeRegistrySlug,
    cityCoreConfig:{berlin:{title:"Queer Berlin"}},getTelemetryServiceClient:()=>({from(table){
      assert.equal(table,"qa_cities");return {select(){return this;},async eq(field,status){
        registryReads++;assert.equal(field,"status");assert.equal(status,"published");
        return registryFailure?{error:{code:"57014"}}:{data:[{slug:"birmingham",name:"Birmingham",status:"published",seo_indexable:true,guide_items:["Keep essential guide"],guide_sources:["https://example.invalid"]}],error:null};
      }};
    }}),
  });
  const registry=await moduleFrom(inject(await read("src/lib/server/cityRegistry.js")));
  await Promise.all([registry.listCityRegistry(),registry.getCityRegistryEntry("birmingham"),registry.listCityRegistry({indexableOnly:true})]);
  assert.equal(registryReads,1,"Registry readers across routes must share one load");
  assert.deepEqual((await registry.getCityRegistryEntry("birmingham")).guide,["Keep essential guide"]);
  cache.clear();registryFailure=true;
  await assert.rejects(registry.listCityRegistry());assert.equal(cache.size,0);
  registryFailure=false;assert.equal((await registry.listCityRegistry()).length,2);

  // Execute the actual city event callback without JSX or a browser. Admin and
  // public callers retain the same supplied client and all returned columns.
  const cityPage=await read("src/app/[city]/CityPageClient.js");
  const body=cityPage.match(/const fetchEvents = useCallback\((async \(\) => \{[\s\S]*?\n  \}), \[city\]\);/)[1];
  let loaded,filterCity;
  const makeEvents=new Function("city","supabase","setEventsLoading","setEventsLoadError","setEventsData","mergeSeedEventsAsync","normalizeEventRange",`return (${body});`);
  const eventClient={from(table){assert.equal(table,"events");let from,to;return {
    select(fields){assert.equal(fields,"*");return this;},eq(field,value){assert.equal(field,"city");filterCity=value;return this;},order(){return this;},
    async range(a,b){from=a;to=b;return {data:rows.filter(row=>row.city===filterCity).slice(from,to+1).map(row=>({...row,event_intel:intel})),error:null};}
  };}};
  await makeEvents("copenhagen",eventClient,()=>{},()=>{},value=>{loaded=value;},async value=>value,value=>value)();
  assert.equal(filterCity,"copenhagen");assert.equal(loaded.length,1001);assert.deepEqual(loaded[0].event_intel,intel);
  await makeEvents("berlin",eventClient,()=>{},()=>{},value=>{loaded=value;},async value=>value,value=>value)();
  assert.equal(filterCity,"berlin");assert.equal(loaded.length,0);

  const ids=new Set(["1","2"]),insert=(row)=>({eventType:"INSERT",new:row}),update=(next,old)=>({eventType:"UPDATE",new:next,old});
  assert.equal(placeRefresh(insert({id:9,city:"berlin"}),"copenhagen",ids),false);
  assert.equal(placeRefresh(insert({id:9,city:"copenhagen"}),"copenhagen",ids),true);
  assert.equal(placeRefresh(update({id:1,city:"berlin"},{id:1}),"copenhagen",ids),true,"Moving an existing venue out must refresh");
  assert.equal(placeRefresh(update({id:9,city:"berlin"},{id:9}),"copenhagen",ids),false);
  assert.equal(placeRefresh({eventType:"DELETE",old:{id:1}},"copenhagen",ids),true);
  assert.equal(placeRefresh({eventType:"DELETE",old:{id:9}},"copenhagen",ids),false);
  assert.equal(placeRefresh({eventType:"DELETE",old:{id:9}},"copenhagen",null),true);
  assert.equal(reviewRefresh(insert({place_id:9}),ids),false);
  assert.equal(reviewRefresh(insert({place_id:1}),ids),true);
  assert.equal(reviewRefresh({eventType:"DELETE",old:{id:123}},ids),true,"Unknown rating deletions must still refresh");
  assert.equal(reviewRefresh(update({place_id:9},{place_id:1}),ids),true);
  assert.equal(reviewRefresh(update({place_id:9},{id:123}),ids),true);

  const hotels=[{id:1,name:"Hotel",type:"hotel",city:"berlin",seo_indexable:false},
    {id:2,name:"Held",type:"hotel",city:"berlin",seo_quality_status:"hold"},
    {id:3,name:"Other",type:"hotel",city:"copenhagen"},
    {id:4,name:"Bar",type:"bar",city:"berlin"}];
  const oldInventory=[...hotels.filter(isPublishedHotel),...excludeDuplicateEntityCopy(hotels.filter(row=>!isPublishedHotel(row)))].filter(row=>evaluateVenueSeoQuality(row).indexable);
  assert.deepEqual(hotels.filter(row=>row.city==="berlin"&&isPublishedHotel(row)),oldInventory.filter(row=>row.city==="berlin"&&row.type==="hotel"),"Scoped hotel guide must preserve published noindex hotels and exclude holds");
  assert.ok(cacheLoads>0);
  console.log("City read efficiency passed: scoped 1001-row events/services, raw full intelligence, shared cache/cold loads, partial failures, published registry, hotel selection and conservative realtime delete/move handling.");
} finally { delete globalThis.__cityReadFixture; }
