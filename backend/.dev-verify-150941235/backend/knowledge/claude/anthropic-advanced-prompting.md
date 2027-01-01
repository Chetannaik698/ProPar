---
title: Anthropic Prompting Guidance for Claude
platform: claude
category: prompt-engineering
tags: [claude, anthropic, instructions, context, examples, evaluation]
---

# Prompting Claude

- State the task and what a successful answer should contain. Make important constraints and output requirements explicit.
- Include the relevant background and source text. Separate them from instructions if the prompt contains mixed content that Claude could confuse.
- Use examples when they clarify a desired style, classification, or output shape. Keep examples relevant and consistent.
- Use XML tags when distinct instructions, documents, examples, or data need clear boundaries. Tags are a tool for complex prompts, not a required wrapper for simple requests.
- With long documents, keep the source material organized and put the question or action after it when that improves focus.
- Give a reason for an unusual constraint when that reason helps Claude apply it correctly.
- Break a task into ordered steps only when sequence or completeness matters. For tool use, make the expected actions and stopping condition clear.
- Evaluate the result against success criteria; revise prompts based on observed failures rather than adding generic instructions.

Keep source text and user intent intact. Do not add a persona, examples, workflow, or extra deliverables unless they improve the requested result.

## Sources

Anthropic, Prompt engineering overview: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview
Anthropic, Claude prompting best practices: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
Checked 2026-12-26.
