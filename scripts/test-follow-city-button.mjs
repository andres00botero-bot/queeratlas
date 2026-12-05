import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/components/favorites/FollowCityButton.js", import.meta.url), "utf8")
  .replace(/^import .*;\r?\n/gm, "").replace("export default function", "function");
const compiled = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.React, jsxFactory: "h", target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }, fileName: "FollowCityButton.jsx" }).outputText;
const h = (type, props, ...children) => ({ type, props: { ...props, children } });
const events = [];
global.window = { dispatchEvent(event) { events.push(event); } };
global.CustomEvent = class { constructor(type, options) { this.type = type; this.detail = options.detail; } };
function render({ user = { id: "owner" }, followedCities = [], error = null, result = true, cityKey = "san-jose" } = {}) {
  const calls = [];
  const document = { followedCities, collections: [{ id: "weekend", name: "Weekend", itemIds: ["7"] }], notes: { "7": "My private note" } };
  const atlas = { data: document, loading: false, saving: false, error, async updateDocument(next) { calls.push(next); return result; }, async reload() { calls.push("reload"); } };
  const Component = new Function("Bookmark", "Check", "LoaderCircle", "usePathname", "useRouter", "useAuth", "useLocale", "useAtlasCollections", "useJoinRedirect", "h", compiled + "\nreturn FollowCityButton;")(
    "Bookmark", "Check", "LoaderCircle", () => "/en/san-jose", () => ({}), () => ({ user, isLoading: false }), () => ({ locale: "en" }),
    () => atlas, () => ({ redirectToJoinWithReturnTarget: (target) => calls.push({ signIn: target }) }), h,
  );
  const tree = Component({ cityKey });
  return { tree, calls, document, button: tree?.props.children[0] };
}
let checked = render();
await checked.button.props.onClick();
assert.deepEqual(checked.calls[0], { ...checked.document, followedCities: ["san-jose"] });
assert.equal(events[0].type, "qa-atlas-collections-changed");
assert.deepEqual(events[0].detail, { owner: "owner" }, "Cross-component signal must not contain private document");
assert.equal(checked.button.props["aria-pressed"], false, "No optimistic following state before confirmed rerender");
checked = render({ followedCities: ["san-jose", "copenhagen"] });
await checked.button.props.onClick();
assert.deepEqual(checked.calls[0].followedCities, ["copenhagen"]);
assert.deepEqual(checked.calls[0].notes, checked.document.notes);
checked = render({ user: null });
await checked.button.props.onClick();
assert.deepEqual(checked.calls, [{ signIn: "/en/san-jose" }]);
assert.equal(checked.button.props.children[1], "Sign in to follow");
checked = render({ error: new Error("conflict") });
await checked.button.props.onClick();
assert.deepEqual(checked.calls, ["reload"], "A stale document requires a reload before another save");
const eventCount = events.length;
checked = render({ result: false });
await checked.button.props.onClick();
assert.equal(events.length, eventCount, "Failed saves must not announce a change");
checked = render({ followedCities: Array.from({ length: 24 }, (_, i) => `city-${i}`) });
assert.equal(checked.button.props.disabled, true);
await checked.button.props.onClick();
assert.equal(checked.calls.length, 0);
assert.equal(render({ cityKey: "São city title" }).tree, null, "Human city titles must not be blindly converted to canonical keys");
console.log("Follow city button: confirmed add/unfollow, private-document preservation, owner-only event, anonymous return target, conflict retry, limit and invalid key passed.");
