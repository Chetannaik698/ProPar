---
title: Structured Prompt Patterns for ChatGPT
platform: chatgpt
category: prompt-patterns
tags: [openai, chatgpt, structured-brief, context, constraints, output]
---

# Build a clear professional brief

OpenAI guidance supports explicit instructions, useful context, examples, and structured sections when they help the task. Use the patterns below as building blocks. Select and fill the sections that matter; do not paste every heading into every prompt.

## Multi-part request

Use a compact brief when the user gives several requirements, context facts, or success conditions.

Task
[State the outcome the user wants.]

Context
[Include relevant background, audience, source material, or current state.]

Requirements
- [Preserve each material constraint or dependency.]
- [State the decisions the model may make and what it must not assume.]

Deliverable
[Describe the requested output, format, and level of detail.]

Validation
[Add a check only when correctness depends on it.]

Omit sections that have no useful content. Write each section with the user's real details, not placeholders.

## Analyze supplied material

Task
[Name what to inspect and the decision or answer needed.]

Source material
[Clearly delimit the text, data, or document excerpts.]

Focus
[Point to the claims, fields, tradeoffs, or risks that matter.]

Output
[Specify a summary, comparison, recommendation, or evidence table if the user needs one.]

Grounding
[Say whether to rely only on supplied material and how to report missing evidence.]

## Exact output or transformation

State the operation, preserve the supplied input, and define the output shape only as precisely as needed. If exact consistency is hard to express, show one small representative example. Do not add a schema or examples when ordinary language is enough.

## Reasoning and planning

State the goal, decision criteria, constraints, and requested conclusion. For work where the order matters, identify the necessary stages and final check. Ask for a concise rationale or evidence when useful; do not request hidden chain-of-thought.

## Context placement

For long context, separate instructions from source material with readable headings or delimiters. Keep the final question clear and close to the material it refers to. Do not turn API roles, model settings, or prompt caching advice into instructions for a normal ChatGPT conversation.

## Source

OpenAI, Prompt engineering: https://developers.openai.com/api/docs/guides/prompt-engineering
Checked 2026-12-26.
