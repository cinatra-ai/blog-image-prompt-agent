// The picture's rules (cinatra-ai/cinatra#6391).
//
// Core's former blog image code made one original landscape 16:9 hero image
// for a company blog post, in a clean, modern, editorial website style,
// preferring a polished marketing-editorial illustration or art-directed scene
// that makes the main business idea clear, with no text, letters, logos, UI
// screenshots, watermarks or split-panel layouts, and with no named people,
// podcast guests, speakers or recognizable brands from the source material.
// That code left core; its rules are part of this agent's instruction now. The
// format and the hero wording hold for the `cover` placement, the one that
// matches the old code's picture; the other placements had no format and get
// none. The style is the default when the run gives no `style`. The bans hold
// for every placement. Each prompt carries its rules in closing sentences,
// because the image tool that makes a picture takes a prompt and no size or
// format input. These tests pin the sentences. They read the SHIPPED flow file.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const oas = JSON.parse(readFileSync(join(root, "cinatra", "oas.json"), "utf8"));
const system = oas.$referenced_components.generate.data.system;

const STYLE =
  "a clean, modern, editorial website style, as a polished marketing-editorial illustration or art-directed scene that makes the main business idea clear";
const COVER = `One original landscape 16:9 hero image for a company blog post, in ${STYLE}.`;
const COVER_STYLED = "One original landscape 16:9 hero image for a company blog post, in this style: <style>.";
const OTHER = "In a clean, modern, editorial website style, as a polished marketing-editorial illustration or art-directed scene that makes the main business idea clear.";
const OTHER_STYLED = "In this style: <style>.";
const BANS =
  "No text, letters, logos, interface screenshots, watermarks or split-panel layouts. No named people, podcast guests, speakers or recognizable brands from the draft.";

test("the constraints state each rule of the picture, word for word", () => {
  for (const rule of [
    "   - A `cover` prompt describes one original landscape 16:9 hero image for a company blog post. The other placements have no fixed format.\n",
    `   - When \`style\` is empty, every prompt takes the default style: ${STYLE}. When \`style\` is not empty, it takes the default's place.\n`,
    "   - Avoid named people, podcast guests, speakers and recognizable brands from the draft. The `style` and `brandKeywords` given for the run may shape the look, but are never drawn in the picture as a logo or a name.\n",
    "   - Avoid text, letters, logos, interface screenshots, watermarks and split-panel layouts in the picture.\n",
    `   - End every prompt with its closing sentences, word for word, so that these rules go with it to the picture. The 30-150 words do not count them. First the style sentence: for a \`cover\` prompt "${COVER}", or, when \`style\` is not empty, "${COVER_STYLED}"; for any other placement "${OTHER}", or, when \`style\` is not empty, "${OTHER_STYLED}" (with the given \`style\` word for word in place of <style>). Then always: "${BANS}"\n`,
  ]) {
    assert.ok(system.includes(rule), `the instruction states: ${rule.trim().slice(0, 80)}`);
  }
  assert.ok(system.includes("If `style` is empty, every prompt takes the default style of the constraints above."));
  assert.ok(!system.includes("free range over style language"), "an empty style no longer leaves the style open");
  assert.ok(
    system.includes(
      "- `prompt` — 30-150 words; concrete, descriptive, image-generator-friendly; positive framing; it ends with the closing sentences of the constraints.\n",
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

test("every example prompt ends with the closing sentences its placement and style call for", () => {
  const examples = [...system.matchAll(/"placement": "(\w+)",\s*"prompt": "([^"]*)"/g)].map((m) => [m[1], m[2]]);
  // The envelope's example shows no inputs (the default style); the worked
  // example's run gives `style: "editorial photography"`.
  const styled = (s) => s.replace("<style>", "editorial photography");
  assert.deepEqual(examples.map(([placement]) => placement), ["cover", "cover", "inline", "social"]);
  const endings = [
    `${COVER} ${BANS}`,
    `${styled(COVER_STYLED)} ${BANS}`,
    `${styled(OTHER_STYLED)} ${BANS}`,
    `${styled(OTHER_STYLED)} ${BANS}`,
  ];
  examples.forEach(([placement, prompt], i) => assert.ok(prompt.endsWith(` ${endings[i]}`), `${placement} example ${i}`));
});
