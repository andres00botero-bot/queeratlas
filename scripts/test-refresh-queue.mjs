import assert from "node:assert/strict";
import { createRefreshQueue } from "../src/lib/refreshQueue.js";

const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};
const tick = () => new Promise(resolve => setImmediate(resolve));

let calls = 0;
let concurrent = 0;
let peak = 0;
let revision = 1;
let displayed = 0;
const first = deferred();
const trailing = deferred();
const refresh = createRefreshQueue(async () => {
  const capturedRevision = revision;
  calls++;
  peak = Math.max(peak, ++concurrent);
  if (calls === 1) await first.promise;
  else await trailing.promise;
  displayed = capturedRevision;
  concurrent--;
});
const settled = refresh();
await tick();
revision = 2;
for (let i = 0; i < 100; i++) assert.equal(refresh(), settled);
assert.equal(calls, 1);
first.resolve();
await tick();
assert.equal(calls, 2);
assert.equal(displayed, 1);
trailing.resolve();
await settled;
assert.equal(displayed, 2, "changes during the first read must be fetched afterward");
assert.equal(peak, 1, "automatic reads must never overlap");
await refresh();
assert.equal(calls, 3, "later independent changes still refresh");

let stoppedCalls = 0;
const stopped = createRefreshQueue(async () => { stoppedCalls++; });
const beforeUnmount = stopped();
stopped.stop();
await beforeUnmount;
await stopped();
assert.equal(stoppedCalls, 0, "cleanup cancels queued reads");

const activeRead = deferred();
let activeCalls = 0;
const active = createRefreshQueue(async () => { activeCalls++; await activeRead.promise; });
const activeResult = active();
await tick();
active();
active.stop();
activeRead.resolve();
await activeResult;
assert.equal(activeCalls, 1, "cleanup prevents the trailing read after an in-flight read");

let attempts = 0;
const retry = createRefreshQueue(async () => { if (++attempts === 1) throw new Error("offline"); });
await assert.rejects(retry(), /offline/);
await retry();
assert.equal(attempts, 2, "a failure must not block later refreshes");

let boundaryCalls = 0;
const boundary = createRefreshQueue(() => {
  if (++boundaryCalls === 1) queueMicrotask(() => queueMicrotask(() => void boundary()));
});
await boundary();
await tick();
assert.equal(boundaryCalls, 2, "an event at the completion boundary must not be lost");
console.log("Refresh queue: burst, trailing freshness, serial reads, cleanup and retry passed.");
