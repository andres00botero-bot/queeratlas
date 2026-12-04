import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const parser = require("@babel/parser");
const ts = require("typescript");
const home = fs.readFileSync("src/components/home/HomePageClient.js", "utf8");
const ast = parser.parse(home, { sourceType: "module", plugins: ["jsx"] });
const component = ast.program.body.find(node => node.type === "ExportDefaultDeclaration").declaration;
const effects = component.body.body.filter(node => node.type === "ExpressionStatement" && node.expression.callee?.name === "useEffect").map(node => home.slice(node.expression.arguments[0].start, node.expression.arguments[0].end));
const recovery = effects.find(code => code.includes('setAuthMode("reset")'));
const autoClose = effects.find(code => code.includes("setShowSignup(false)"));
const welcome = effects.find(code => code.includes('privacyCall("state")'));
assert.ok(recovery && autoClose && welcome, "Exercise actual homepage effects");

async function runEffect(code, recoveryIntent, member = true) {
  const changes = [];
  const jobs = [];
  const state = {
    isPasswordRecovery: recoveryIntent, isMember: member, isAuthLoading: false,
    queueMicrotask: job => jobs.push(job),
    setShowSignup: value => changes.push(["modal", value]),
    setAuthMode: value => changes.push(["mode", value]),
    setAuthMessage: value => changes.push(["message", value]),
    setShowMemberWelcome: value => changes.push(["welcome", value]),
    privacyCall: async () => { changes.push(["privacyRead"]); return { profile: {} }; },
  };
  vm.runInNewContext(`(${code})()`, state);
  for (const job of jobs) await job();
  return changes;
}
assert.deepEqual(await runEffect(recovery, true), [["modal", true], ["mode", "reset"], ["message", ""]], "Authenticated recovery must open reset without reading a consumed URL hash");
assert.deepEqual(await runEffect(autoClose, true), [], "Member auto-close must not hide recovery");
assert.deepEqual(await runEffect(welcome, true), [["welcome", false]], "Welcome must not fetch or interrupt recovery");
assert.deepEqual(await runEffect(recovery, false), [], "Magic-link login must not open reset");
assert.deepEqual(await runEffect(autoClose, false), [["modal", false]], "Ordinary member sign-in still closes auth UI");

function renderComponent(file, exportsName, dependencies) {
  const source = fs.readFileSync(file, "utf8");
  const transformed = ts.transpileModule(source, { fileName: "component.jsx", compilerOptions: { jsx: ts.JsxEmit.React, jsxFactory: "jsx", jsxFragmentFactory: "Fragment", module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const sandboxModule = { exports: {} };
  const tree = (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) });
  vm.runInNewContext(transformed, { module: sandboxModule, exports: sandboxModule.exports, require: id => dependencies[id] || {}, jsx: tree, Fragment: "fragment", queueMicrotask: job => job(), window: { location: { pathname: "/", search: "", hash: "" } } });
  return sandboxModule.exports[exportsName];
}
const react = { useRef: () => ({ current: null }), useCallback: fn => fn, useEffect: () => {}, useState: initial => [initial, () => {}] };
const locale = { useLocale: () => ({ locale: "en", t: (_key, fallback) => fallback }) };
let cancelled = 0;
const Modal = renderComponent("src/components/home/HomeAuthModal.js", "default", {
  react,
  "@/components/i18n/LocaleProvider": locale,
  "@/lib/memberSocialCopy": { memberSocialCopy: () => ({}) },
});
const modalProps = {
  showSignup: true, authMode: "reset", authMessage: "", emailInput: "", passwordInput: "", resetPasswordInput: "GoodPassword!", resetPasswordConfirmInput: "GoodPassword!", signupForm: {},
  setShowSignup: () => {}, setAuthMode: () => {}, setAuthMessage: () => {}, setAuthLoading: () => {}, setResetPasswordInput: () => {}, setResetPasswordConfirmInput: () => {},
  trackKpiEvent: () => {}, onCancelPasswordRecovery: () => { cancelled++; },
};
function nodes(tree) { return !tree || typeof tree !== "object" ? [] : [tree, ...(tree.children || []).flatMap(nodes)]; }
const rendered = Modal(modalProps);
const back = nodes(rendered).find(node => node.type === "button" && node.children.includes("Back"));
assert.ok(back);
back.props.onClick();
assert.equal(cancelled, 1, "Explicit Back clears recovery presentation intent");
const close = nodes(rendered).find(node => node.type === "button" && node.props["aria-label"] === "Close member access");
assert.ok(close);
close.props.onClick();
assert.equal(cancelled, 2, "Explicit Close clears recovery presentation intent");

const updates = [];
let updateError = new Error("Synthetic password update failure");
const updateProps = { ...modalProps,
  updatePassword: async () => ({ error: updateError }),
  setAuthMode: value => updates.push(["mode", value]),
  setResetPasswordInput: value => updates.push(["password", value]),
  setResetPasswordConfirmInput: value => updates.push(["confirmation", value]),
};
const update = nodes(Modal(updateProps)).find(node => node.type === "button" && node.children.includes("Update password"));
assert.ok(update);
await update.props.onClick();
assert.deepEqual(updates, [], "Failed update must retain reset mode and entered password");
assert.equal(cancelled, 2, "Failed update must not cancel recovery intent");
updateError = null;
await update.props.onClick();
assert.deepEqual(updates, [["mode", "signin"], ["password", ""], ["confirmation", ""]], "Successful update clears password fields");

let recoveryIntent = true;
const Reminder = renderComponent("src/components/community/ProfileSetupReminder.js", "default", {
  react: { ...react, useState: initial => [initial === null ? { userId: "member", complete: false, deleting: false } : initial, () => {}] },
  "next/navigation": { usePathname: () => "/", useRouter: () => ({ replace: () => {} }) },
  "@/lib/auth": { useAuth: () => ({ user: { id: "member" }, isLoading: false, isPasswordRecovery: recoveryIntent }) },
  "@/components/i18n/LocaleProvider": locale,
  "@/lib/memberSocialCopy": { memberSocialCopy: () => ({}) },
});
assert.equal(Reminder(), null, "Incomplete-profile gate is exempt during recovery");
recoveryIntent = false;
assert.equal(Reminder().type, "dialog", "Incomplete-profile gate resumes after recovery finishes/cancels");
console.log("Recovery UI: authenticated reset, consumed hash, ordinary sign-in, cancellation and profile gating verified.");
