import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { PGlite } from "../node_modules/.cache/privacy-test-runtime/package/dist/index.js";
const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const user = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const db = new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    insert into auth.users values('${user}'),('${other}');`);
  const sql = await read("supabase/geocode-quota-v1.sql");
  await db.exec(sql); await db.exec(sql);
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    await assert.rejects(db.query("select * from qa_consume_geocode_quota($1,2)", [user]), { code: "42501" });
    await assert.rejects(db.query("select * from qa_geocode_private.usage"), { code: "42501" });
    await db.exec("reset role");
  }
  await db.exec("set role service_role");
  const consume = async (id = user, units = 2) => (await db.query("select * from qa_consume_geocode_quota($1,$2)", [id, units])).rows[0];
  for (let i=0;i<44;i++) assert.equal((await consume()).allowed, true);
  const race = await Promise.all([consume(),consume()]);
  assert.equal(race.filter(row => row.allowed).length, 1);
  assert.ok(race.find(row => !row.allowed).retry_after > 0);
  assert.equal((await db.query("select used from qa_geocode_private.usage where scope_key='global-day'")).rows[0].used,90);
  await db.query("update qa_geocode_private.usage set window_end=now()-interval '1 second' where scope_key=$1", ['user-minute:'+user]);
  assert.equal((await consume()).allowed,true);
  await db.query("update qa_geocode_private.usage set used=1000 where scope_key=$1", ['user-day:'+user]);
  assert.equal((await consume()).allowed,false);
  await db.query("update qa_geocode_private.usage set used=3000 where scope_key='global-day'");
  assert.equal((await consume(other)).allowed,false);
  assert.equal((await db.query("select used from qa_geocode_private.usage where scope_key=$1", ['user-day:'+other])).rows[0].used,0);
  await assert.rejects(consume(user,0),{ code:"22023" });
  await db.exec("reset role");
  await db.query("delete from auth.users where id=$1", [user]);
  assert.equal((await db.query("select count(*)::integer n from qa_geocode_private.usage where owner_id=$1", [user])).rows[0].n,0);
} finally { await db.close(); }

const clean = source => source.replace(/^import[\s\S]*?;\r?\n/gm, "").replace(/^export /gm, "");
const guard = await read("src/lib/server/geocodeGuard.js");
const token = "00000000-0000-4000-8000-000000000003";
function fixture(source) {
  const state = { calls:[],reservations:[],quota:true,quotaError:false,empty:false,status:200,missingCoordinates:false,outside:false };
  const context = vm.createContext({ Request,Response,URL,URLSearchParams,AbortSignal,DOMException,setTimeout,clearTimeout,
    console:{error(){}}, process:{env:{MAPBOX_TOKEN:"fixture-token"}},
    getAuthenticatedRequestContext: async request => request.headers.get("authorization")==="Bearer fixture-session" ? {user:{id:user}} : null,
    getTelemetryServiceClient: () => ({rpc(name,args){ assert.equal(name,"qa_consume_geocode_quota");state.reservations.push(args);
      return {abortSignal: async () => ({data:[{allowed:state.quota,retry_after:30}],error:state.quotaError?{code:"fixture"}:null})}; }}),
    resolveServerCityGeocodingContext: async () => ({city:"Copenhagen",country:"Denmark",center:[12.57,55.67],bounds:{west:12,east:13,south:55,north:56}}),
    isCoordinateInsideBounds: ({lat,lng},b) => lat>=b.south&&lat<=b.north&&lng>=b.west&&lng<=b.east,
    fetch: async (url,options) => {state.calls.push({url,options});if(options.signal?.aborted)throw new DOMException("fixture abort","AbortError");
      if(url.includes("/retrieve/")) return Response.json({features:[{geometry:{coordinates:state.missingCoordinates?[]:state.outside?[0,0]:[12.57,55.67]},properties:{name:"Chosen address"}}]});
      if(url.includes("/geocode/v6/"))return Response.json({features:[{id:"geo-id",geometry:{coordinates:[12.57,55.67]},properties:{full_address:"12 Main Street, Copenhagen"}}]});
      return Response.json({suggestions:state.empty?[]:[{mapbox_id:"mb:123",full_address:"12 Main Street, Copenhagen"}]},{status:state.status});
    },
  });
  vm.runInContext(clean(guard)+clean(source),context);
  const request = (query="",auth=true,headers={}) => new Request("https://atlas.test/api/geocode?city=copenhagen&sessionToken="+token+query,
    {headers:{...(auth?{authorization:"Bearer fixture-session"}:{}),...headers}});
  return {state,context,run:(query,auth,headers)=>context.GET(request(query,auth,headers))};
}
const suggest = fixture(await read("src/app/api/geocode/suggest/route.js"));
assert.equal((await suggest.run("&q=12+Main",false)).status,401);
assert.equal((await suggest.run("&q=12+Main",true,{origin:"https://other.test"})).status,403);
assert.equal((await suggest.run("&q="+"x".repeat(201))).status,400);
assert.equal((await suggest.run("&q=12+Main&allowOutsideCity=bad")).status,400);
assert.equal(suggest.state.calls.length,0);
suggest.state.quota=false;
const denied=await suggest.run("&q=12+Main");assert.equal(denied.status,429);assert.equal(denied.headers.get("Retry-After"),"30");assert.equal(suggest.state.calls.length,0);
suggest.state.quota=true;suggest.state.quotaError=true;
assert.equal((await suggest.run("&q=12+Main")).status,503);assert.equal(suggest.state.calls.length,0);
suggest.state.quotaError=false;
const found=await suggest.run("&q=12+Main&userId="+other);assert.equal(found.status,200);
assert.equal((await found.json()).suggestions[0].provider,"mapbox-searchbox");
assert.equal(found.headers.get("Cache-Control"),"private, no-store");
assert.equal(suggest.state.calls.length,1,"A normal address suggestion must not call two providers");
assert.ok(suggest.state.calls[0].url.includes("session_token="+token));
assert.ok(suggest.state.calls[0].options.signal instanceof AbortSignal);
assert.equal(suggest.state.reservations.at(-1).p_user_id,user,"Caller cannot choose another quota identity");
assert.equal(suggest.state.reservations.at(-1).p_units,2);
suggest.state.empty=true;
const fallback=await suggest.run("&q=12+Main");assert.equal((await fallback.json()).suggestions[0].provider,"mapbox-geocoding-v6");assert.equal(suggest.state.calls.length,3);
suggest.state.status=402;assert.equal((await suggest.run("&q=12+Main")).status,503);assert.equal(suggest.state.calls.length,4);
const controller=new AbortController();controller.abort();assert.ok(suggest.context.geocodeSignal({signal:controller.signal}).aborted);

const retrieve=fixture(await read("src/app/api/geocode/retrieve/route.js"));
assert.equal((await retrieve.run("&id=mb:123",false)).status,401);assert.equal(retrieve.state.calls.length,0);
assert.equal((await retrieve.run("&id=mb:123")).status,200);assert.equal(retrieve.state.reservations[0].p_units,1);
retrieve.state.outside=true;assert.equal((await retrieve.run("&id=mb:123")).status,422);
assert.equal((await retrieve.run("&id=mb:123&allowOutsideCity=true")).status,200);
retrieve.state.missingCoordinates=true;assert.equal((await retrieve.run("&id=mb:123&allowOutsideCity=true")).status,422);
retrieve.state.quota=false;const calls=retrieve.state.calls.length;assert.equal((await retrieve.run("&id=mb:123")).status,429);assert.equal(retrieve.state.calls.length,calls);

const picker=await read("src/components/location/VenueLocationPicker.js");
const start=picker.indexOf("async function authenticatedGeocodeFetch");const end=picker.indexOf("function createSessionToken",start);
let signedIn=true,clientFetches=0;
const client=vm.createContext({DOMException,supabase:{auth:{getSession:async()=>({data:{session:signedIn?{access_token:"fixture"}:null}})}},
  fetch:async(url,options)=>{clientFetches++;assert.equal(options.headers.Authorization,"Bearer fixture");return {ok:true};}});
vm.runInContext(picker.slice(start,end),client);
await client.authenticatedGeocodeFetch("/api/geocode/suggest");signedIn=false;
await assert.rejects(client.authenticatedGeocodeFetch("/api/geocode/retrieve"),/sign in again/);assert.equal(clientFetches,1);
console.log("Geocode security passed: real atomic SQL quotas/expiry/privacy, role grants, authenticated suggest/retrieve/client headers, no upstream on invalid/denied requests, one-provider normal path, fallback, deadlines and coordinate bounds.");
