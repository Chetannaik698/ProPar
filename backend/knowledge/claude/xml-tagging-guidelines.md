---
title: When to Structure a Claude Prompt
platform: claude
category: prompt-engineering
tags: [claude, anthropic, xml, context, prompt-structure]
---

# Claude prompt structure

Claude can use XML tags to distinguish prompt parts, especially when instructions are mixed with long source documents, examples, or multiple data blocks. Use clear, consistent names such as task, context, examples, or input only when those boundaries help.

A simple request can stay in ordinary prose. Do not wrap every prompt in a generic role, task, context, instructions, and output-format scaffold. Preserve user-provided markup as source content unless the user asks to change it.

For long-context work, organize the supplied material and put the specific question or requested operation after it when useful. Make the evidence requirement explicit if the answer must be grounded in those documents.

Use a concise example only when it conveys a format or judgment that is otherwise hard to describe. Add ordered stages only if the work genuinely depends on sequence.

## Sources

Anthropic, Prompt engineering overview: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview
Anthropic, Claude prompting best practices: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
Checked 2026-12-26.
