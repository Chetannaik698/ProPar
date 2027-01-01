---
title: Structured Prompt Patterns for Gemini
platform: gemini
category: prompt-patterns
tags: [gemini, google, structured-brief, context, examples, output-format]
---

# Build a specific Gemini prompt

Google's guidance emphasizes clear, specific instructions, relevant context, constraints, examples when useful, and a clear response shape. A concise sectioned brief is a strong choice for a multi-part request. These are adaptable patterns, not one mandatory template.

## Multi-part request

Task
[State the result the user needs.]

Context
[Include relevant audience, background, and source material.]

Requirements
- [List only material constraints, dependencies, or boundaries.]
- [Name what must be preserved or checked.]

Response format
[Describe the deliverable and level of detail.]

Use only the sections that help Gemini produce the requested result. Fill them with known facts instead of leaving template placeholders.

## Document or data analysis

Reference material
[Organize the supplied documents, excerpts, or data.]

Task
[Say exactly what to inspect or answer.]

Focus
[Identify the important claims, comparisons, or fields.]

Output
[Request the needed summary, table, recommendation, or extraction.]

For long context, put the task after the material when that makes the question easier to locate. Clearly separate source material from instructions.

## Exact format or style

State the required output shape and include a compact example if the format or style is hard to explain. Keep all examples consistent. Do not add examples, a persona, or extra formatting requirements when they do not improve the result.

## Multi-step work

Break work into meaningful stages only when the order matters or there are separate deliverables. State dependencies and the final check. Avoid asking for hidden reasoning.

## Images, audio, video, or files

Name what Gemini should inspect and what answer or transformation is needed. Point out relevant regions, time ranges, or fields when known. Do not imply an unavailable attachment or search tool is present.

## Source

Google, Gemini prompt design strategies: https://ai.google.dev/gemini-api/docs/prompting-strategies
Checked 2026-12-26.
