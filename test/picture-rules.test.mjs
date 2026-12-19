// The picture's rules (cinatra-ai/cinatra#6391).
//
// Core's former blog image code asked for one original landscape 16:9 image,
// with no text, letters, logos, UI screenshots, watermarks or split-panel
// layouts, and with no named people, podcast guests, speakers or recognizable
// brands from the source material. That code left core; its rules are part of
// this agent's instruction now, and each prompt carries them in one closing
// sentence, because the image tool that makes a picture takes a prompt and no
// size or format input. These tests pin the sentences. They read the SHIPPED
// flow file.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const oas = JSON.parse(readFileSync(join(root, "cinatra", "oas.json"), "utf8"));
const system = oas.$referenced_components.generate.data.system;

const CLOSING =
  "Landscape 16:9. No text, letters, logos, interface screenshots, watermarks or split-panel layouts. No named people, podcast guests, speakers or recognizable brands from the draft.";

test("the constraints state each rule of the picture, word for word", () => {
  for (const rule of [
    "   - Every prompt describes one original landscape 16:9 picture.\n",
    "   - Avoid named people, and the podcast guests, speakers and recognizable brands that appear in the draft as its subjects (other companies among them). The `style` and `brandKeywords` given for the run may shape the look, but are never drawn in the picture as a logo or a name.\n",
    "   - Avoid text, letters, logos, interface screenshots, watermarks and split-panel layouts in the picture.\n",
    `   - End every prompt with this sentence, word for word, so that these rules go with it to the picture: "${CLOSING}" The 30-150 words do not count it.\n`,
  ]) {
    assert.ok(system.includes(rule), `the instruction states: ${rule.trim()}`);
  }
  assert.ok(
    system.includes(
      "- `prompt` — 30-150 words; concrete, descriptive, image-generator-friendly; positive framing; it ends with the closing sentence of the constraints.\n",
    ),
  );
});

test("the constraints the instruction already had stay", () => {
  for (const rule of [
    "   - Avoid people's likenesses (no real names, no specific public figures).",
    "   - Avoid copyrighted characters and trademarked logos.\n",
    "   - Avoid brand names other than those provided in the input `brandKeywords` array.\n",
  ]) {
    assert.ok(system.includes(rule), `the instruction still states: ${rule.trim()}`);
  }
});

test("every example prompt ends with the closing sentence", () => {
  const examples = [...system.matchAll(/"prompt": "([^"]*)"/g)].map((m) => m[1]);
  assert.equal(examples.length, 4);
  for (const example of examples) assert.ok(example.endsWith(` ${CLOSING}`), example.slice(0, 60));
});
