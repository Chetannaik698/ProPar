---
title: OpenAI Prompt Guidance and Common Pitfalls
platform: chatgpt
category: prompt-engineering
tags: [openai, chatgpt, clarity, context, examples, output]
---

# OpenAI prompt guidance

## Apply when useful

- Be specific about the task and intended result.
- Include only context and constraints that can change the answer.
- Separate instructions from quoted or untrusted source text when confusion is possible.
- Give examples when the requested style or output is difficult to explain precisely.
- Use concrete limits when a word count, number of items, or other bound matters.
- For long or multi-part inputs, organize relevant material and state what to do with it.
- Ask for checks or a concise rationale when the result needs verification.

## Avoid

- A universal heading order for every prompt.
- Repeating the same requirement in several forms.
- Asking for hidden reasoning or an unnecessarily long process narration.
- Adding API configuration or model-selection instructions to a normal ChatGPT conversation.
- Inventing examples, facts, constraints, or output sections the user did not request.

Choose the smallest structure that preserves the information needed for a correct result.

## Source

OpenAI, Prompt engineering: https://developers.openai.com/api/docs/guides/prompt-engineering
Checked 2026-12-26.
