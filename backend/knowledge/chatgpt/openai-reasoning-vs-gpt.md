---
title: Model-Agnostic OpenAI Prompting
platform: chatgpt
category: prompt-engineering
tags: [openai, chatgpt, model-agnostic, prompt-design]
---

# Keep ChatGPT prompts task-centered

Do not assume a prompt needs a different fixed template for a reasoning model or a general-purpose model. Make the task clear, supply relevant context and limits, and define the output or checks only when they affect success.

For a complex task, state the outcome and constraints instead of prescribing a private thought process. For a tightly specified transformation, explain the required steps or show the expected result shape. Keep the level of detail tied to the task.

Avoid model-specific API settings in a prompt intended for the ChatGPT conversation UI.

## Source

OpenAI, Prompt engineering: https://developers.openai.com/api/docs/guides/prompt-engineering
Checked 2026-12-26.
