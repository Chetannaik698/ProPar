---
title: Anthropic Advanced Prompting Standards
platform: claude
category: prompt-engineering
tags: [claude, xml-tags, anthropic, role-prompting, structured-prompting]
---

# Reviewing a draft for Claude

## Source text and instructions

Look for places where Claude might mistake an example for an instruction, apply a rule to the wrong passage, or assume unsupported context. Keep the actual task clear in ordinary language. Preserve any XML or code the user supplied as source material. Avoid introducing new structural tags.

## Missing references

When the user says "fix this" or "compare it with the earlier version", identify the intended text or version from their draft and relevant history. If the reference could mean two different things, ask which one matters before rewriting.

## Evidence

If the user needs an answer grounded in a document, say which claim Claude should check against it. Avoid implying the document supports the claim before it has been checked.
