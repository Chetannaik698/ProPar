---
title: OpenAI Prompt Design for ChatGPT
platform: chatgpt
category: context-engineering
tags: [openai, chatgpt, context, instructions, output-format]
---

# OpenAI prompt design

Use the shape that fits the request; the documentation does not require one fixed template for every prompt.

- State the intended result clearly. Add success criteria when the user can describe what a useful result must satisfy.
- Give relevant context, constraints, source material, and examples. Keep unrelated background out.
- For complex requests, use concise Markdown headings or clear delimiters when they help separate instructions, context, and source text. For simple requests, use direct prose.
- Ask for an exact format only when it matters. Show a small example when prose alone is unlikely to convey the required shape.
- For reasoning work, describe the goal and important limits. Do not ask for hidden chain-of-thought; request a concise explanation, evidence, or verification when useful.
- Put validation steps in the prompt when correctness depends on checking an output, calculation, or change.

These are prompt-writing heuristics for ChatGPT conversations. API-specific message roles, model settings, and structured-output options belong in the application using the API, not in an ordinary chat prompt unless the user explicitly asks for them.

## Source

OpenAI, Prompt engineering: https://developers.openai.com/api/docs/guides/prompt-engineering
Checked 2026-12-26.
