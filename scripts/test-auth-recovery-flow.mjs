import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { memberReturnTarget } from "../src/lib/memberReturnTarget.js";

const readSource = (name) => readFile(new URL(`../src/lib/${name}`, import.meta.url), "utf8");
const [recoverySource, supabaseSource, authSource] = await Promise.all([
  readSource("authRecoveryFlow.js"), readSource("supabase.js"), readSource("auth.js"),
]);
const executable = (source) => source.replace(/^import[\s\S]*?from\s+["'][^"']+["'];?\s*/gm, "").replace(/^export\s+/gm, "");
const session = { user: { id: "recovery-fixture", email: "fixture@example.test" } };

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function storage(initial = {}) {
  const values = { ...initial };
  Object.defineProperties(values, {
    getItem: { value: (key) => values[key] ?? null },
    setItem: { value: (key, value) => { values[key] = String(value); } },
    removeItem: { value: (key) => { delete values[key]; } },
  });
  return values;
}

// Execute the real Supabase initializer and AuthProvider. Only external services,
// browser navigation and React scheduling are adapters; recovery decisions stay
// in production code. No email, password or network request leaves this process.
function harness({ hash = "", profileComplete = true, holdPrivacy = false } = {}) {
  const hydration = deferred();
  const privacy = deferred();
  const redirects = [];
  const privacyCalls = [];
  const updates = [];
  const localStorage = storage({ qa_post_login_target: "/ambassador" });
  const sessionStorage = storage();
  const location = { origin: "https://example.test", pathname: "/en", search: "", hash, replace: (target) => redirects.push(target) };
  const window = { location, dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
  const state = [];
  let cursor = 0;
  let dirty = false;
  let effects = [];
  let current;
  let listener;
  let updateResult = { data: { user: session.user }, error: null };
  let throwUpdate = false;
  const sameDependencies = (a, b) => a && b && a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
  const fakeClient = {
    auth: {
      storageKey: "fixture-auth",
      getSession: () => hydration.promise,
      onAuthStateChange(callback) { listener = callback; return { data: { subscription: { unsubscribe() { listener = null; } } } }; },
      async updateUser(payload) {
        updates.push(payload);
        if (throwUpdate) throw new Error("Fixture network failure");
        return updateResult;
      },
      async signOut() { listener?.("SIGNED_OUT", null); return { error: null }; },
    },
    from(table) {
      assert.equal(table, "member_profiles");
      const query = {
        select() { return query; }, eq() { return query; },
        async maybeSingle() { return { data: { display_name: "Fixture", avatar_path: "" }, error: null }; },
        async upsert() { return { error: null }; },
      };
      return query;
    },
  };
  const context = vm.createContext({
    memberReturnTarget,
    window, localStorage, sessionStorage, console, URLSearchParams, URL, Event, AbortController,
    process: { env: { NEXT_PUBLIC_SUPABASE_URL: "https://project.example.test", NEXT_PUBLIC_SUPABASE_KEY: "fixture-public-key" } },
    queueMicrotask, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {},
    createClient() { location.hash = ""; return fakeClient; },
    createContext: () => ({}), useContext: () => current,
    useState(initial) {
      const index = cursor++;
      if (!state[index]) state[index] = { value: typeof initial === "function" ? initial() : initial };
      return [state[index].value, (next) => {
        const value = typeof next === "function" ? next(state[index].value) : next;
        if (!Object.is(value, state[index].value)) { state[index].value = value; dirty = true; }
      }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!state[index]) state[index] = { current: initial };
      return state[index];
    },
    useMemo(callback, dependencies) {
      const index = cursor++;
      if (!state[index] || !sameDependencies(state[index].dependencies, dependencies)) state[index] = { value: callback(), dependencies };
      return state[index].value;
    },
    useEffect(callback, dependencies) {
      const index = cursor++;
      const previous = state[index];
      if (!previous || !sameDependencies(previous.dependencies, dependencies)) {
        state[index] = { dependencies, cleanup: previous?.cleanup };
        effects.push(() => { state[index].cleanup?.(); state[index].cleanup = callback(); });
      }
    },
    emptyMemberProfile: { displayName: "", avatarPath: "", avatarUrl: "" },
    getMemberProfile: () => ({ displayName: "Fixture", avatarPath: "", avatarUrl: "" }),
    saveMemberProfile() {}, captureOperationalError() {},
    resolveAdminAccess: async () => ({ isAdmin: false }),
    privacyCall(operation) {
      privacyCalls.push(operation);
      return holdPrivacy ? privacy.promise : Promise.resolve({ profile_complete: profileComplete, profile: {} });
    },
    privateAvatar: async () => "", prepareMemberImage: async () => null,
    getLocaleFromPathname: () => "en", toLocalePath: (target) => `/en${target}`,
  });
  const providerSource = executable(authSource).replace(/return <AuthContext\.Provider value=\{value\}>\{children\}<\/AuthContext\.Provider>;/, "return value;");
  assert(!providerSource.includes("<AuthContext.Provider"), "Harness must adapt only the provider presentation, not auth behavior");
  vm.runInContext(`${executable(recoverySource)}\n${executable(supabaseSource)}\n${providerSource}\nglobalThis.renderProvider = () => AuthProvider({ children: null });`, context);
  function render() {
    dirty = false;
    cursor = 0;
    current = context.renderProvider();
    const pending = effects;
    effects = [];
    pending.forEach((effect) => effect());
  }
  render();
  return {
    get value() { return current; }, redirects, privacyCalls, updates, localStorage, location,
    hydrate(nextSession) { hydration.resolve({ data: { session: nextSession } }); },
    emit(event, nextSession = session) { assert(listener, "Auth listener must be subscribed"); listener(event, nextSession); },
    failUpdate(error, shouldThrow = false) { updateResult = { data: null, error }; throwUpdate = shouldThrow; },
    succeedUpdate() { updateResult = { data: { user: session.user }, error: null }; throwUpdate = false; },
    resolvePrivacy() { privacy.resolve({ profile_complete: false, profile: {} }); },
    async flush() {
      for (let turn = 0; turn < 30; turn++) { await Promise.resolve(); if (dirty) render(); }
    },
    dispose() { state.forEach((slot) => slot?.cleanup?.()); },
  };
}

const recovered = harness({ hash: "#access_token=fixture&type=recovery", profileComplete: false });
assert.equal(recovered.location.hash, "", "Supabase fixture cleans the callback URL before provider mounting");
assert.equal(recovered.value.isPasswordRecovery, false, "First client presentation must match server markup before recovery UI mounts");
// Ordinary session events may arrive before the queued presentation update.
// The synchronous recovery latch must already protect routing at that point.
recovered.emit("SIGNED_IN");
recovered.hydrate(session);
await recovered.flush();
assert.equal(recovered.value.user.id, session.user.id);
assert.equal(recovered.value.isPasswordRecovery, true, "Captured recovery intent must survive SDK cleanup and mount after the hydration-safe first render");
assert.equal(recovered.privacyCalls.length, 0, "Recovery must not start ordinary profile/onboarding routing");
assert.equal(recovered.localStorage.getItem("qa_post_login_target"), "/ambassador", "Recovery must not consume the pending ordinary login target");
assert.equal(recovered.redirects.length, 0);
recovered.emit("INITIAL_SESSION");
recovered.emit("SIGNED_IN");
await recovered.flush();
assert.equal(recovered.value.isPasswordRecovery, true, "Other session events cannot clear a pending password reset");
assert.equal(recovered.redirects.length, 0);
assert.equal(recovered.privacyCalls.length, 0);

recovered.failUpdate({ message: "Fixture rejected password" });
assert((await recovered.value.updatePassword("fixture-password")).error);
await recovered.flush();
assert.equal(recovered.value.isPasswordRecovery, true, "A rejected update must leave reset mode available for correction");
recovered.failUpdate(null, true);
assert((await recovered.value.updatePassword("fixture-password")).error);
await recovered.flush();
assert.equal(recovered.value.isPasswordRecovery, true, "A network exception must leave reset mode available for retry");
recovered.succeedUpdate();
assert.equal((await recovered.value.updatePassword("fixture-password")).error, null);
await recovered.flush();
assert.equal(recovered.value.isPasswordRecovery, false, "Successful password update finishes recovery");
assert.equal(recovered.updates.length, 3);
recovered.dispose();

const earlyRecovery = harness();
earlyRecovery.emit("PASSWORD_RECOVERY");
earlyRecovery.hydrate(session);
await earlyRecovery.flush();
assert.equal(earlyRecovery.value.isPasswordRecovery, true, "A recovery event before hydration is retained even without a recovery hash");
assert.equal(earlyRecovery.localStorage.getItem("qa_post_login_target"), "/ambassador");
assert.equal(earlyRecovery.privacyCalls.length, 0);
assert.equal(earlyRecovery.redirects.length, 0);
earlyRecovery.dispose();

const lateRecovery = harness();
lateRecovery.hydrate(null);
await lateRecovery.flush();
assert.equal(lateRecovery.value.isPasswordRecovery, false);
lateRecovery.emit("PASSWORD_RECOVERY");
await lateRecovery.flush();
assert.equal(lateRecovery.value.isPasswordRecovery, true, "Recovery received after hydration must activate the reset form");
assert.equal(lateRecovery.redirects.length, 0);
await lateRecovery.value.signOut();
await lateRecovery.flush();
assert.equal(lateRecovery.value.isPasswordRecovery, false, "Signing out clears stale recovery mode");
lateRecovery.dispose();

const interruptedRouting = harness({ holdPrivacy: true });
interruptedRouting.hydrate(session);
await interruptedRouting.flush();
assert.equal(interruptedRouting.privacyCalls.length, 1, "Fixture must reach the in-flight normal routing check");
interruptedRouting.emit("PASSWORD_RECOVERY");
interruptedRouting.resolvePrivacy();
await interruptedRouting.flush();
assert.equal(interruptedRouting.value.isPasswordRecovery, true);
assert.equal(interruptedRouting.redirects.length, 0, "An older in-flight login route cannot navigate away after recovery starts");
assert.equal(interruptedRouting.localStorage.getItem("qa_post_login_target"), "/ambassador", "An interrupted normal routing check must leave its target untouched");
interruptedRouting.dispose();

for (const profileComplete of [false, true]) {
  const magic = harness({ hash: "#access_token=fixture&type=magiclink", profileComplete });
  magic.hydrate(null);
  await magic.flush();
  magic.emit("SIGNED_IN");
  await magic.flush();
  assert.equal(magic.value.isPasswordRecovery, false, "Ordinary magic-link sign-in cannot become password recovery");
  assert.equal(magic.localStorage.getItem("qa_post_login_target"), null);
  assert.deepEqual(magic.redirects, [profileComplete ? "/ambassador" : "/en/privacy-settings?onboarding=1"], "Ordinary login retains its profile setup and allowed-target routing");
  magic.dispose();
}

console.log("Auth recovery: SDK URL cleanup, hydration/event sequencing, redirect suppression, update retry/completion, signout and ordinary magic-link routing passed.");
