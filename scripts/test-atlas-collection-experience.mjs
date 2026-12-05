import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import * as items from "../src/features/favorites/logic/atlasCollectionItems.js";
import { getAtlasCopy } from "../src/lib/i18n/atlasCollections.js";
import { citySelectionPath } from "../src/lib/cityRouting.js";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = fs.readFileSync("src/components/favorites/AtlasCollections.js", "utf8");
const compiled = ts.transpileModule(source, { fileName: "component.jsx", compilerOptions: { jsx: ts.JsxEmit.React, jsxFactory: "jsx", jsxFragmentFactory: "Fragment", module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const copy = getAtlasCopy("en");
let state = [], cursor = 0;
const react = {
  useState(initial) { const i = cursor++; if (!(i in state)) state[i] = typeof initial === "function" ? initial() : initial; return [state[i], (value) => { state[i] = typeof value === "function" ? value(state[i]) : value; }]; },
  useRef: () => ({ current: null }), useEffect: () => {}, useMemo: (fn) => fn(),
};
const exportsObject = {};
let stored = { collections: [{ id: "mine", name: "My night", itemIds: ["1"] }], notes: {} };
const props = {
  store: { get data() { return stored; }, loading: false, saving: false, error: null, unavailable: false, updateDocument: async (next) => { stored = next; return true; }, reload: () => {} },
  savedPlaces: [{ id: 1, name: "Coffee fixture", city: "berlin", type: "cafe" }, { id: 2, name: "Hotel fixture", city: "copenhagen", type: "hotel" }],
  savedEvents: [{ id: 3, name: "Future fixture", city: "berlin", date: "2099-01-01" }, { id: 4, name: "Past fixture", city: "berlin", date: "2000-01-01" }],
  onUnsave: () => {}, onOpenCalendar: () => {}, onReminder: () => {},
};
const dependencies = {
  react, "next/link": { default: "a" }, "lucide-react": new Proxy({}, { get: (_, key) => String(key) }),
  "@/components/i18n/LocaleProvider": { useLocale: () => ({ locale: "en" }) },
  "@/lib/i18n/atlasCollections": { getAtlasCopy }, "@/features/favorites/useAtlasCollections": {},
  "@/features/favorites/logic/atlasCollectionItems": items,
  "@/lib/cityRouting": { citySelectionPath }, "@/lib/i18n/localeRouting": { toLocalePath: (path) => path },
  "@/features/favorites/favoritesPageUtils": { formatCityLabel: (value) => value },
  "./AtlasCollections.module.css": { default: {} },
};
vm.runInNewContext(compiled, { exports: exportsObject, require: (id) => dependencies[id], Fragment: "fragment", jsx: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }), Intl, Date, crypto: { randomUUID: () => "new-list" }, window: { confirm: () => true } });
const render = () => { cursor = 0; return exportsObject.AtlasCollectionsView(props); };
const nodes = (tree) => !tree || typeof tree !== "object" ? [] : [tree, ...tree.children.flatMap(nodes)];
const text = (tree) => typeof tree === "string" || typeof tree === "number" ? String(tree) : tree?.children?.map(text).join("") || "";
const find = (tree, predicate) => { const node = nodes(tree).find(predicate); assert.ok(node, "Expected element missing"); return node; };
const button = (tree, label) => find(tree, (node) => node.type === "button" && text(node) === label);

let tree = render();
assert.ok(text(tree).includes("Coffee fixture"));
assert.ok(!text(tree).includes("Past fixture"), "Old events are separated, not deleted");
const link = find(tree, (node) => node.props.href === "/berlin?placeId=1");
assert.ok(link, "Saved detail link preserves selection");
button(tree, copy.newCollection).props.onClick(); tree = render();
assert.ok(nodes(tree).some((node) => node.type === "dialog"), "Editor uses a focus-containing native dialog");
const name = find(tree, (node) => node.type === "input" && node.props.maxLength === 60);
name.props.onChange({ target: { value: "Sunday coffee" } }); tree = render();
await find(tree, (node) => node.type === "form").props.onSubmit({ preventDefault() {} }); tree = render();
assert.equal(stored.collections.at(-1).name, "Sunday coffee");
assert.equal(stored.collections[0].itemIds[0], "1", "Creating a list preserves saves and other lists");
button(tree, copy.addNote).props.onClick(); tree = render();
find(tree, (node) => node.type === "textarea").props.onChange({ target: { value: "A private reminder\nSecond line" } }); tree = render();
await find(tree, (node) => node.type === "form").props.onSubmit({ preventDefault() {} }); tree = render();
assert.equal(stored.notes["1"], "A private reminder\nSecond line");
const search = find(tree, (node) => node.props.type === "search");
search.props.onChange({ target: { value: "Hotel" } }); tree = render();
assert.ok(text(tree).includes("Hotel fixture"));
assert.ok(!nodes(tree).some((node) => node.type === "article" && text(node).includes("Coffee fixture")));
button(tree, copy.clearFilters).props.onClick(); tree = render();
button(tree, copy.past).props.onClick(); tree = render();
assert.ok(text(tree).includes("Past fixture"));
assert.ok(!nodes(tree).some((node) => node.type === "article" && text(node).includes("Coffee fixture")));
props.store.unavailable = true; tree = render();
assert.equal(button(tree, copy.newCollection).props.disabled, true);
assert.ok(text(tree).includes(copy.unavailable));
props.store.unavailable = false;
tree = render();
find(tree, (node) => node.type === "button" && text(node).startsWith("My night")).props.onClick(); tree = render();
button(tree, copy.rename).props.onClick(); tree = render();
stored = { ...stored, collections: [] }; tree = render();
await find(tree, (node) => node.type === "form").props.onSubmit({ preventDefault() {} }); tree = render();
assert.ok(!nodes(tree).some((node) => node.type === "dialog"), "Concurrent list removal closes stale rename instead of throwing");

const future = { id: 7, savedType: "event", date: "2099-03-28T00:00:00Z" };
assert.equal(items.itemDateKey(future), "2099-03-28");
assert.equal(items.itemDateKey({ date: "2026-02-31" }), "");
const ongoing = { id: 8, savedType: "event", date: "2026-12-04", end_date: "2026-12-07" };
assert.equal(items.filterCollectionItems([ongoing], { today: "2026-12-05" }).length, 1);
assert.equal(items.filterCollectionItems([ongoing], { today: "2026-12-05", period: "past" }).length, 0);
assert.equal(items.savedItemCategory({ type: "cruise_club" }), "clubs");
assert.equal(items.savedCityKey("San_Jose"), "san jose");
assert.deepEqual(items.filterCollectionItems([{ id: 1, savedType: "place", city: "berlin", name: "Coffee" }], { collection: { itemIds: [] } }), []);
const keys = Object.keys(copy).sort();
for (const language of ["es", "fr", "de", "pt"]) assert.deepEqual(Object.keys(getAtlasCopy(language)).sort(), keys);
console.log("Atlas experience: actual UI create/note/filter/past/error actions, canonical links and five-language parity passed.");
