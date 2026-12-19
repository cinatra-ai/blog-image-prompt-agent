# Blog Image Prompt Agent

Writes ready-to-use image prompts for a finished blog draft. The agent reads the draft, proposes where images belong (cover, inline, social) and writes one image description per spot, each with a short editorial rationale. It produces text only and generates no images. It needs no external credentials: it runs on the platform LLM bridge.

The only required input is `draft`, an object with `title`, `excerpt` and `content`. Optional inputs are `count` (default 3, capped at 5), `placements` (default `cover`, `inline`, `social`), `style` and `brandKeywords`. When `count` allows, every placement is used once before any repeats. With `brandKeywords`, at least half of the prompts carry a keyword.

A `cover` prompt describes one original landscape 16:9 hero image for a company blog post. Without a `style`, every prompt takes a clean, modern, editorial website style; a given `style` takes its place. Each prompt ends with closing sentences that rule out text, letters, logos, interface screenshots, watermarks, split-panel layouts, and named people, podcast guests, speakers or recognizable brands from the draft.

The agent returns `prompts` and `notes`. Each prompt holds `placement`, `prompt` and `rationale`. The `notes` field says how the prompts were spread and records trade-offs, such as a capped `count`. A `count` below 1 gives an empty `prompts` list and a reason in `notes`.

An optional context slot, `imagePromptContext`, lets you attach up to five brand-voice or blog-post artifacts before the prompts are written.

## Works with

- Cinatra blog-post artifacts
- Cinatra brand-voice artifacts
- Any image generator that accepts text prompts

## Capabilities

- Propose image placements for a blog draft: cover, inline and social
- Write an image-generator-ready prompt for each placement
- Give each prompt an editorial rationale for its placement
- Apply an optional style and weave in brand keywords
- Cap the prompt count at five and explain trade-offs in the notes
