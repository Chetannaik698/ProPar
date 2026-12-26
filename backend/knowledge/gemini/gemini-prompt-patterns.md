---
title: Adaptive Prompt Patterns for Gemini
platform: gemini
category: prompt-patterns
tags: [gemini, google, prompt-patterns, task, context, examples]
---

# Choose a prompt pattern by task

These are practical prompt-writing patterns based on Google's guidance, not required templates.

- **Simple task:** State the desired action directly and include any essential detail.
- **Mixed task and source material:** Separate the request from the input with a clear, consistent delimiter.
- **Precise output:** Name the required format and include an example only when it reduces ambiguity.
- **Document analysis:** Supply the relevant documents, state what to inspect, and place the question after the material when useful.
- **Multi-part work:** Break the request into meaningful components and make dependencies clear.
- **Current information:** Ask Gemini to verify current facts when its search capability is available and the task depends on up-to-date information.
- **Multimodal input:** Identify what to inspect in the supplied image, audio, video, or file and what result is needed.

Do not add a persona, XML scaffold, reasoning configuration, or extra stages by default. Adapt the structure to the request.

## Source

Google, Gemini prompt design strategies: https://ai.google.dev/gemini-api/docs/prompting-strategies
Checked 2026-12-26.
