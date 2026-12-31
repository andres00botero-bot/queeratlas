import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createPendingLoad } from "../src/lib/pendingLoad.js";

const fixture={
  supabase:{},readLocalJson:()=>[],writeLocalJson:()=>{},createPendingLoad,
  mergeSeedEventsAsync:async rows=>rows,
  normalizeEventRange:row=>row,mapGlobalEventRow:row=>row,
  upcomingPublicEvents:rows=>rows,
};
let fallbackReads=0,apiReads=0,failFallback=false;
const intel={queue_wait:"Use the side entrance",source_excerpt:"Keep all editorial evidence"};
fixture.fetchEventRows=async()=>{
  fallbackReads++;
  await Promise.resolve();
  return failFallback?{data:[],error:{code:"57014"}}:{data:[{id:2,event_intel:intel}],error:null};
};
let source=await readFile(new URL("../src/features/events/eventDataApi.js",import.meta.url),"utf8");
source=source.replace(/^import \{ ([^}]+) \} from [^;]+;/gm,(_,names)=>`const { ${names} } = globalThis.__eventRequestFixture;`);
globalThis.__eventRequestFixture=fixture;
const previousFetch=globalThis.fetch,previousWindow=globalThis.window;
let finish;
try {
  globalThis.window={};
  globalThis.fetch=async()=>{
    apiReads++;
    await new Promise(resolve=>{finish=resolve;});
    return {ok:true,json:async()=>({data:[{id:1,event_intel:intel}]})};
  };
  const {fetchEventsData}=await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
  const first=fetchEventsData(),second=fetchEventsData();
  await Promise.resolve();await Promise.resolve();
  assert.equal(apiReads,1,"Overlapping loads must share the API request");
  finish();
  const result=await Promise.all([first,second]);
  assert.deepEqual(result[0].data[0].event_intel,intel);
  assert.deepEqual(result[0],result[1]);assert.equal(fallbackReads,0);
  const later=fetchEventsData();await Promise.resolve();await Promise.resolve();
  assert.equal(apiReads,2,"A later refresh must not retain an old browser result");
  finish();await later;

  globalThis.fetch=async()=>{apiReads++;throw Error("Synthetic API outage");};
  const fallback=await Promise.all([fetchEventsData(),fetchEventsData()]);
  assert.equal(fallbackReads,1,"An overlapping fallback must also perform one DB load");
  assert.deepEqual(fallback[0].data[0].event_intel,intel);
  failFallback=true;
  assert.equal((await fetchEventsData()).error.code,"57014");
  failFallback=false;
  assert.equal((await fetchEventsData()).error,null,"A failed load must be retried on the next refresh");
  delete globalThis.window;
  const callsBeforeServer=apiReads;
  await fetchEventsData();
  assert.equal(apiReads,callsBeforeServer,"Server compatibility path must not use a relative browser URL");
  console.log("Event request coalescing passed: concurrent API/fallback loads, fresh later reads, complete intel, retry after failure and server compatibility.");
} finally {
  globalThis.fetch=previousFetch;
  if(previousWindow===undefined)delete globalThis.window;else globalThis.window=previousWindow;
  delete globalThis.__eventRequestFixture;
}
