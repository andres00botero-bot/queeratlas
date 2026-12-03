/** Share one in-flight load, retaining neither fulfilled values nor errors. */
export function createPendingLoad(loader) {
  let pending = null;

  return function loadPending() {
    if (!pending) {
      pending = Promise.resolve().then(loader).finally(() => {
        pending = null;
      });
    }
    return pending;
  };
}
