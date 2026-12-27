---
title: Structured Prompt Patterns for Claude
platform: claude
category: prompt-engineering
tags: [claude, anthropic, xml, context, examples, output-format]
---

# Structure a Claude prompt when the task needs it

Claude prompting guidance recommends clear, direct instructions and explicit output requirements. XML tags can help when a prompt combines instructions with long source text, examples, or multiple data blocks. Keep simple tasks in clean prose. Tags and sections are useful boundaries, not decoration.

## Complex task with mixed material

<task>
[State the requested result.]
</task>

<context>
[Give relevant background, audience, and constraints.]
</context>

<requirements>
- [Include the important limits and conditions.]
- [Say how to handle uncertainty or missing evidence, if relevant.]
</requirements>

<output_format>
[Specify the needed structure, length, or format.]
</output_format>

<input>
[Place user-provided source material here.]
</input>

Use only the tags that resolve a real boundary. Preserve the actual source text and remove sections that do not apply.

## Long documents or evidence

<context>
[Place the supplied documents or excerpts here, organized by source.]
</context>

<task>
[Ask the specific question or name the analysis after the material.]
</task>

<grounding>
[Explain what claims must be supported and what to do if the documents do not answer the question.]
</grounding>

Put the question after long context when that makes the task easier to follow. Do not imply Claude can see a file or source that was not supplied.

## Examples and exact formats

Use a small, relevant example when it shows a style or output pattern that is difficult to describe. Keep examples distinct from the task input. State exact output constraints only when they matter. For a multi-stage workflow, list the stages only when sequence and completion checks are important.

## Prompt quality checklist

- Lead with the task and the useful result.
- Keep necessary context distinct from instructions.
- Preserve names, numbers, dates, negations, and user-supplied wording.
- Explain unusual constraints when the reason helps Claude apply them.
- Keep private reasoning requests out; ask for concise evidence or a rationale when wanted.
- Do not add an arbitrary persona, generic policy block, or empty headings.

## Sources

Anthropic, Prompt engineering overview: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview
Anthropic, Claude prompting best practices: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
Checked 2026-12-26.
