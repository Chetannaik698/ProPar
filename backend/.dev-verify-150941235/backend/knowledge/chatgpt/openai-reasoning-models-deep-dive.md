---
title: Prompting OpenAI Reasoning Models
platform: chatgpt
category: prompt-engineering
tags: [openai, reasoning, goals, constraints, verification]
---

# Reasoning requests

For tasks that need analysis, planning, comparison, or careful synthesis, state the outcome and the information the model should use. Add decision criteria, hard constraints, and verification requirements when they matter.

Do not prescribe hidden chain-of-thought or add a long sequence of internal reasoning steps by default. If the user needs transparency, ask for a concise rationale, key evidence, assumptions, or a check against stated criteria.

Do not assume all ChatGPT models behave identically. Keep guidance task-centered and avoid model names, API settings, or behavior claims unless the user names a model and those details are relevant.

## Source

OpenAI, Prompt engineering: https://developers.openai.com/api/docs/guides/prompt-engineering
Checked 2026-12-26.
