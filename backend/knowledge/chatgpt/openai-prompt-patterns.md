---
title: Adaptive Prompt Patterns for ChatGPT
platform: chatgpt
category: prompt-patterns
tags: [openai, chatgpt, task, context, examples, formatting]
---

# Choose a prompt pattern by task

These patterns summarize useful options from OpenAI's prompt-engineering guidance. They are not a required template.

- **Direct request:** State the task and desired result in natural language.
- **Request with source text:** State what to do, then clearly delimit the text when it could be mistaken for instructions.
- **Complex brief:** Group the goal, relevant context, constraints, and requested deliverable with short headings.
- **Exact output shape:** Name required fields or show a compact example. Use a schema only when the output must be machine-readable or exact.
- **Grounded answer:** Identify the supplied sources to use and how to handle missing evidence.
- **Reasoning task:** State the objective, decision criteria, constraints, and desired conclusion. Ask for a concise rationale or checks if useful; do not prescribe hidden reasoning.
- **Long input:** Put the relevant material in a readable order and make the question or requested action unambiguous.

Examples and delimiters should solve a real ambiguity. Keep a simple prompt simple.

## Source

OpenAI, Prompt engineering: https://developers.openai.com/api/docs/guides/prompt-engineering
Checked 2026-12-26.
