import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { compileFunction } from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = readFileSync(new URL("../app/dogs/[dogId]/DogDetailEdits.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
  },
  fileName: "DogDetailEdits.tsx",
});
const loadComponent = compileFunction(outputText, ["require", "exports", "fetch", "FormData"]);

const dogId = 10;
const updatedDog = () => Response.json({ dog_id: dogId });
const unconfirmed = "The update could not be confirmed. Check the dog’s details before retrying.";

function createHarness(respond = updatedDog, overrides = {}) {
  const calls = [];
  const state = [];
  let hookIndex = 0;
  let refreshCount = 0;
  const react = {
    useState(initial) {
      const index = hookIndex++;
      if (!(index in state)) {
        state[index] = typeof initial === "function" ? initial() : initial;
      }
      return [state[index], (value) => {
        state[index] = typeof value === "function" ? value(state[index]) : value;
      }];
    },
    useRef(initial) {
      const index = hookIndex++;
      return (state[index] ??= { current: initial });
    },
    useTransition() {
      hookIndex++;
      return [false, (callback) => callback()];
    },
  };
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: Symbol("Fragment") },
    "next/navigation": { useRouter: () => ({ refresh: () => refreshCount++ }) },
  };
  const exports = {};

  loadComponent(
    (name) => {
      assert.ok(Object.hasOwn(modules, name), `Unexpected component import: ${name}`);
      return modules[name];
    },
    exports,
    async (url, options) => {
      calls.push({ url, options });
      return respond();
    },
    function TestFormData(form) { return form.data; },
  );

  return {
    calls,
    refreshCount: () => refreshCount,
    render() {
      hookIndex = 0;
      return exports.default({
        dogId,
        canUpdateSex: true,
        breedOptions: ["Beagle", "Mixed", "Poodle", "Unknown"],
        canUpdateAlterationStatus: true,
        manufacturerOptions: ["HomeAgain"],
        children: null,
        ...overrides,
      });
    },
  };
}

function nodes(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap((node) => nodes(node, predicate));
  if (!tree || typeof tree !== "object") return [];
  const descendants = nodes(tree.props?.children, predicate);
  return predicate(tree) ? [tree, ...descendants] : descendants;
}

function text(tree) {
  if (Array.isArray(tree)) return tree.map(text).join(" ");
  if (typeof tree === "object" && tree !== null) return text(tree.props?.children);
  return typeof tree === "string" || typeof tree === "number" ? String(tree) : "";
}

function one(tree, predicate, label) {
  const found = nodes(tree, predicate);
  assert.equal(found.length, 1, label);
  return found[0];
}

function openForm(harness, label) {
  one(harness.render(), (node) => node.type === "button" && text(node).trim() === label, label)
    .props.onClick();
  return one(harness.render(), (node) => node.type === "form", `${label} form`);
}

function submitEvent(fields = {}) {
  const data = new FormData();
  for (const [key, values] of Object.entries(fields)) {
    for (const value of [values].flat()) data.append(key, value);
  }
  return {
    preventDefault() {},
    currentTarget: { data, reset() { for (const key of Object.keys(fields)) data.delete(key); } },
  };
}

function expectFailure(harness, message) {
  const tree = harness.render();
  one(tree, (node) => node.type === "form", "failed form stays open");
  const feedback = text(one(tree, (node) => node.props?.role === "alert", "error feedback")).trim();
  assert.ok(feedback.length > 0);
  if (message) assert.equal(feedback, message);
  assert.equal(harness.refreshCount(), 0);
}

function expectSuccess(harness) {
  const tree = harness.render();
  assert.equal(nodes(tree, (node) => node.type === "form").length, 0);
  assert.ok(text(one(tree, (node) => node.props?.role === "status", "success feedback")).trim());
  assert.equal(harness.refreshCount(), 1);
}

const microchipFields = {
  microchipNumber: "012345678",
  isoCompliant: "false",
  manufacturerName: "HomeAgain",
};

for (const [label, saveLabel, fields, payload] of [
  ["Update Sex", "Save Sex", { sex: "Female" }, { action: "updateSex", sex: "Female" }],
  ["Update Breed", "Save Breed", { breedNames: ["Beagle", "Poodle"] },
    { action: "updateBreed", breedNames: ["Beagle", "Poodle"] }],
  ["Update Alteration Status", "Save Alteration Status", {}, { action: "setAlterationStatus" }],
  ["Add Microchip", "Save Microchip Status", microchipFields,
    { action: "addMicrochip", microchip: { ...microchipFields, isoCompliant: false } }],
]) {
  test(`${label} sends the PATCH payload and refreshes after success`, async () => {
    const harness = createHarness();
    const form = openForm(harness, label);
    one(form, (node) => node.type === "button" && text(node).trim() === saveLabel, saveLabel);
    await form.props.onSubmit(submitEvent(fields));
    assert.equal(harness.calls.length, 1);
    const [{ url, options }] = harness.calls;
    assert.equal(url, `/api/dogs/${dogId}`);
    assert.equal(options.method, "PATCH");
    assert.equal(new Headers(options.headers).get("Content-Type"), "application/json");
    assert.deepEqual(JSON.parse(options.body), payload);
    expectSuccess(harness);
  });
}

for (const [label, fields] of [
  ["Update Sex", { sex: "Unknown" }],
  ["Update Breed", {}],
  ["Update Breed", { breedNames: ["Unknown", "Beagle"] }],
  ["Add Microchip", { ...microchipFields, microchipNumber: "12345678" }],
  ["Add Microchip", { ...microchipFields, isoCompliant: "" }],
]) {
  test(`${label} rejects invalid fields ${JSON.stringify(fields)} without sending a request`, async () => {
    const harness = createHarness();
    await openForm(harness, label).props.onSubmit(submitEvent(fields));
    expectFailure(harness);
    assert.equal(harness.calls.length, 0);
  });
}

test("server rejection displays the API error and leaves fields available for retry", async () => {
  const message = "This microchip number is already registered.";
  let firstAttempt = true;
  const harness = createHarness(() => {
    if (!firstAttempt) return updatedDog();
    firstAttempt = false;
    return Response.json({ error: message }, { status: 409 });
  });
  const event = submitEvent(microchipFields);
  await openForm(harness, "Add Microchip").props.onSubmit(event);
  expectFailure(harness, message);
  const form = one(harness.render(), (node) => node.type === "form", "retry form");
  await form.props.onSubmit(event);
  assert.equal(harness.calls.length, 2);
  assert.equal(harness.calls[0].options.body, harness.calls[1].options.body);
  expectSuccess(harness);
});

for (const [status, message] of [
  [400, "Invalid breed or microchip manufacturer."],
  [401, "Unauthorized."],
  [403, "Permission denied."],
  [404, "Dog not found."],
  [409, "This dog already has a microchip."],
  [500, "Internal server error."],
]) {
  test(`HTTP ${status} shows the API message and keeps the form available`, async () => {
    const harness = createHarness(() => Response.json({ error: message }, { status }));
    const event = submitEvent(microchipFields);
    await openForm(harness, "Add Microchip").props.onSubmit(event);
    expectFailure(harness, message);
    assert.equal(harness.calls.length, 1);
    assert.equal(event.currentTarget.data.get("microchipNumber"), microchipFields.microchipNumber);
  });
}

for (const [status, message] of [
  [401, "Sign in again before saving changes."],
  [500, unconfirmed],
]) {
  test(`a non-JSON ${status} response shows safe feedback without exposing HTML`, async () => {
    const harness = createHarness(() => new Response("<html>Error details</html>", { status }));
    await openForm(harness, "Update Sex").props.onSubmit(submitEvent({ sex: "Male" }));
    expectFailure(harness, message);
  });
}

for (const [label, respond] of [
  ["network failure", () => { throw new TypeError("Offline"); }],
  ["HTTP 202 with matching dog ID", () => Response.json({ dog_id: dogId }, { status: 202 })],
  ["invalid JSON", () => new Response("Not JSON")],
  ["incorrect dog ID", () => Response.json({ dog_id: dogId + 1 })],
]) {
  test(`${label} keeps the form open without refreshing`, async () => {
    const harness = createHarness(respond);
    await openForm(harness, "Update Sex").props.onSubmit(submitEvent({ sex: "Male" }));
    assert.equal(harness.calls.length, 1);
    expectFailure(harness, unconfirmed);
  });
}

test("submitting twice before rerender sends one request while the first is pending", async () => {
  const { promise, resolve } = Promise.withResolvers();
  const harness = createHarness(() => promise);
  const form = openForm(harness, "Update Alteration Status");
  const first = form.props.onSubmit(submitEvent());
  const second = form.props.onSubmit(submitEvent());
  assert.equal(harness.calls.length, 1);
  assert.equal(harness.refreshCount(), 0);
  const pending = one(harness.render(), (node) => node.type === "form", "pending form");
  assert.equal(pending.props["aria-busy"], true);
  assert.equal(one(pending, (node) => node.type === "fieldset", "pending fieldset").props.disabled, true);
  resolve(updatedDog());
  await Promise.all([first, second]);
  expectSuccess(harness);
});

test("hidden actions are omitted and cancelling an available edit sends no request", () => {
  const harness = createHarness(updatedDog, {
    canUpdateSex: false,
    breedOptions: null,
    manufacturerOptions: null,
  });
  assert.deepEqual(
    nodes(harness.render(), (node) => node.type === "button").map(text),
    ["Update Alteration Status"],
  );
  const form = openForm(harness, "Update Alteration Status");
  one(form, (node) => node.type === "button" && text(node) === "Cancel", "Cancel").props.onClick();
  assert.equal(nodes(harness.render(), (node) => node.type === "form").length, 0);
  assert.equal(harness.calls.length, 0);
});

test("updated server props remove the completed action and keep its success feedback", async () => {
  const eligibility = {
    canUpdateSex: true,
    breedOptions: null,
    manufacturerOptions: null,
    canUpdateAlterationStatus: false,
  };
  const harness = createHarness(updatedDog, eligibility);
  await openForm(harness, "Update Sex").props.onSubmit(submitEvent({ sex: "Male" }));
  eligibility.canUpdateSex = false;
  expectSuccess(harness);
  assert.equal(nodes(harness.render(), (node) => node.type === "button").length, 0);
});

test("opening, cancelling, and saving request focus on the appropriate element", async () => {
  const harness = createHarness();
  const focus = [];
  const form = openForm(harness, "Update Sex");
  form.props.ref({ focus: () => focus.push("form") });

  const openButton = one(harness.render(), (node) => node.props?.["aria-expanded"] === true, "edit opener");
  openButton.props.ref.current = { focus: () => focus.push("opener") };
  one(form, (node) => node.type === "button" && text(node) === "Cancel", "Cancel").props.onClick();

  const heading = one(harness.render(), (node) => node.type === "h2", "actions heading");
  heading.props.ref.current = { focus: () => focus.push("heading") };
  await openForm(harness, "Update Sex").props.onSubmit(submitEvent({ sex: "Male" }));
  assert.deepEqual(focus, ["form", "opener", "heading"]);
});
