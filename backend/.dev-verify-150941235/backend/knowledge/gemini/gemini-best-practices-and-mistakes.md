---
title: Google Gemini Prompt Design Guidance
platform: gemini
category: prompt-optimization
tags: [gemini, google, context, examples, output-format, long-context]
---

# Prompting Gemini

- Give a clear, specific instruction and the context required to answer it.
- State constraints, audience, and output format when they materially affect the result.
- Add examples when they clarify the desired style or structure; keep them relevant and consistently formatted.
- Break complex work into smaller parts when the parts have a real sequence or separate deliverables.
- For long-context tasks, organize the material and place the task or question after it when that helps focus the response.
- Use consistent separators for mixed instructions, data, and source material.
- Ask for current-source checking when the facts are time-sensitive and the receiving Gemini experience has search access.

Avoid adding API parameters, thinking-level settings, or a fixed XML/Markdown template to a normal Gemini conversation prompt. Keep the prompt proportionate to the task.

## Source

Google, Gemini prompt design strategies: https://ai.google.dev/gemini-api/docs/prompting-strategies
Checked 2026-12-26.
