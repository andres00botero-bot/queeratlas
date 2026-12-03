// Collapse a burst of invalidations into one current read and one trailing read.
// The trailing read must run: a change may arrive after the current read began.
export function createRefreshQueue(run) {
  let pending = null;
  let dirty = false;
  let stopped = false;

  const request = () => {
    if (stopped) return Promise.resolve();
    dirty = true;
    if (pending) return pending;
    pending = Promise.resolve().then(async () => {
      try {
        let failure;
        while (dirty && !stopped) {
          dirty = false;
          try { await run(); failure = undefined; }
          catch (error) { failure = error; }
        }
        if (failure) throw failure;
      } finally {
        // Clear in the same continuation as the last dirty check. A separate
        // Promise.finally would leave a microtask gap that could lose an event.
        pending = null;
      }
    });
    return pending;
  };

  request.stop = () => { stopped = true; dirty = false; };
  return request;
}
