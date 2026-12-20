// Pins the declared item members of this agent's `prompts` bridge output.
//
// The runtime asks the model for exactly the shape this agent declares: an
// object level with NO declared members is sent closed and empty, so an answer
// carries nothing there. `prompts` therefore has to declare the members its
// consumers read — the BlogImagePrompt shape locked in the generate node's own
// operating instructions: { placement, prompt, rationale }.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const oas = JSON.parse(
  readFileSync(fileURLToPath(new URL("../cinatra/oas.json", import.meta.url)), "utf8"),
);

const MEMBERS = ["placement", "prompt", "rationale"];

function outputsOf(holder) {
  assert.ok(Array.isArray(holder?.outputs), "expected an outputs array");
  return holder.outputs;
}

function promptsOutput(holder, where) {
  const found = outputsOf(holder).find((output) => output?.title === "prompts");
  assert.ok(found, `expected a 'prompts' output on ${where}`);
  return found;
}

function assertDeclaredMembers(output, where) {
  const items = output?.json_schema?.items;
  assert.ok(items, `${where}: prompts declares no json_schema.items`);
  assert.equal(items.type, "object", `${where}: prompts items are not an object level`);
  assert.ok(
    items.properties && typeof items.properties === "object",
    `${where}: prompts items declare no members (free-form); the request can promise nothing about them`,
  );
  assert.deepEqual(
    Object.keys(items.properties).sort(),
    [...MEMBERS].sort(),
    `${where}: prompts items must declare exactly the BlogImagePrompt members`,
  );
  for (const member of MEMBERS) {
    assert.equal(
      items.properties[member].type,
      "string",
      `${where}: prompts item member '${member}' must be declared a string`,
    );
  }
  assert.deepEqual(
    [...(items.required ?? [])].sort(),
    [...MEMBERS].sort(),
    `${where}: prompts items must require every BlogImagePrompt member`,
  );
}

test("the generate bridge node declares the prompts item members", () => {
  const generate = oas["$referenced_components"]?.generate;
  assert.equal(generate?.component_type, "ApiNode", "expected the generate ApiNode");
  assertDeclaredMembers(promptsOutput(generate, "the generate node"), "the generate node");
});

test("the end node carries the same declared prompts item members", () => {
  const end = oas["$referenced_components"]?.end;
  assert.equal(end?.component_type, "EndNode", "expected the end EndNode");
  assertDeclaredMembers(promptsOutput(end, "the end node"), "the end node");
});

test("the flow output carries the same declared prompts item members", () => {
  assertDeclaredMembers(promptsOutput(oas, "the flow output"), "the flow output");
});

// The step's tool offer (cinatra-ai/cinatra#6431). A model step that declares no tool list is offered
// the whole toolbox at run time. Each model step declares exactly the tools it uses: an empty list
// means the step is offered no tool at all, the skill tools included, so a step that reads a skill
// names the skill kinds. The generate step makes no tool call, so it declares the empty list.
const OFFER_STEP_IDS = ["generate"];
const OFFER_PKG = JSON.parse(
  readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8"),
);
// The run's built-in tool kinds a list may name (STEP_BUILTIN_TOOL_TYPES in the application).
const OFFER_BUILTIN_KINDS = ["shell", "container_skills", "web_search", "sandbox_execution"];
const OFFER_SKILL_KINDS = ["shell", "container_skills"];
const OFFER_TEMPLATE = /\{\{[\s\S]*?\}\}|\{#[\s\S]*?#\}/g;
// A call to a name with an underscore that is neither a built-in kind nor a consumed primitive.
const OFFER_CALL = /\b([a-z][a-z0-9]*(?:_[a-z0-9]+)+)\(/g;
// The names to look for come from the built-in kinds and the consumed primitives, not from a shape pattern,
// so a built-in kind without an underscore (shell) is found too.
const offerKnownTools = () => [...new Set([...OFFER_BUILTIN_KINDS, ...offerConsumed])];
const offerUnknownCalls = (step) => {
  const out = new Set();
  for (const raw of offerStrings(step.data ?? {})) {
    for (const m of raw.replace(OFFER_TEMPLATE, " ").matchAll(OFFER_CALL)) {
      if (!offerKnownTools().includes(m[1])) out.add(m[1]);
    }
  }
  return [...out];
};
const offerStrings = (v, out = []) => {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) for (const x of v) offerStrings(x, out);
  else if (v && typeof v === "object") for (const x of Object.values(v)) offerStrings(x, out);
  return out;
};
// Every model step (an ApiNode that calls the model bridge), found at any depth.
const offerModelSteps = (node, found = new Map()) => {
  if (Array.isArray(node)) for (const x of node) offerModelSteps(x, found);
  else if (node && typeof node === "object") {
    if (node.component_type === "ApiNode" && typeof node.url === "string" && node.url.endsWith("/api/llm-bridge")) {
      found.set(node.id, node);
    }
    for (const v of Object.values(node)) offerModelSteps(v, found);
  }
  return found;
};
// The tools a step's call names: functions its text calls (template slots left out) and the toolboxes it attaches.
const offerToolsNamed = (step) => {
  const names = new Set();
  for (const raw of offerStrings(step.data ?? {})) {
    const text = raw.replace(OFFER_TEMPLATE, " ");
    for (const known of offerKnownTools()) if (new RegExp(`\\b${known}\\(`).test(text)) names.add(known);
  }
  for (const id of step.data?.toolbox_ids ?? []) names.add(id);
  if (typeof step.data?.tool === "string") names.add(step.data.tool);
  return [...names];
};
const offerReadsASkill = (OFFER_PKG.cinatra.dependencies ?? []).some((d) => d.kind === "skill");
const offerConsumed = (OFFER_PKG.cinatra.consumes ?? []).map((c) => c.primitive);

test("every model step declares the tools it may use, in the form the run reads, and the list is exactly the tools it uses (red: a model step with no list, a list that holds a tool the step does not use or misses one it uses or the skill kinds, a duplicate, a blank, a name with a space or a capital, a tool the package does not consume)", () => {
  const steps = offerModelSteps(oas);
  assert.deepEqual([...steps.keys()].sort(), OFFER_STEP_IDS);
  for (const [id, step] of steps) {
    const cinatra = step.metadata?.cinatra ?? {};
    assert.ok(Object.hasOwn(cinatra, "tools"), `${id} declares metadata.cinatra.tools`);
    const list = cinatra.tools;
    assert.ok(Array.isArray(list), `${id}: the list is a list`);
    for (const name of list) {
      assert.equal(typeof name, "string", `${id}: an entry is text`);
      assert.notEqual(name.trim(), "", `${id}: an entry is not blank`);
      assert.ok(!/\s/.test(name), `${id}: ${name} holds no space`);
      assert.equal(name, name.toLowerCase(), `${id}: ${name} is lower case`);
    }
    assert.equal(new Set(list).size, list.length, `${id}: no name twice`);
    assert.deepEqual(offerUnknownCalls(step), [], `${id}: its text calls a tool that is neither a built-in kind nor consumed`);
    const wanted = [...offerToolsNamed(step), ...(offerReadsASkill ? OFFER_SKILL_KINDS : [])];
    assert.deepEqual([...list].sort(), [...new Set(wanted)].sort(), `${id}: the list is exactly the tools it uses`);
    for (const name of list) {
      assert.ok(
        OFFER_BUILTIN_KINDS.includes(name) || offerConsumed.includes(name),
        `${id}: ${name} is neither a built-in kind nor a primitive the package consumes`,
      );
    }
  }
});

test("a built-in kind without an underscore is found in a step's text: a made-up step that calls shell(...) must list shell", () => {
  const madeUp = { data: { system: "Read the skill with shell({ command: \"cat SKILL.md\" }) first, then answer.", user: "Do it for {{ shell(x) }}." } };
  assert.deepEqual(offerToolsNamed(madeUp), ["shell"]);
  assert.deepEqual(offerToolsNamed({ data: { system: "No call here, only the word shell." } }), []);
});

test("the generate step is offered no tool: an empty list, no toolbox, no skill, and no tool called in its text", () => {
  const step = offerModelSteps(oas).get("generate");
  assert.deepEqual(step.metadata.cinatra.tools, []);
  assert.ok(!Object.hasOwn(step.metadata.cinatra, "toolboxes"));
  assert.ok(!Object.hasOwn(step.data, "toolbox_ids"));
  assert.deepEqual(offerToolsNamed(step), []);
  assert.equal(offerReadsASkill, false);
  assert.deepEqual(OFFER_PKG.cinatra.consumes, []);
  assert.deepEqual(OFFER_PKG.cinatra.toolAccess, []);
  assert.match(step.data.system, /Do not call any tool/);
});
