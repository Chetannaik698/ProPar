---
title: Claude System Prompting & XML Tagging Guidelines
platform: claude
category: prompt-engineering
tags: [claude, anthropic, xml-tags, system-prompt, prompt-patterns, rag, context-engineering]
---

# Claude Prompt Engineering Guide

Use the patterns below to understand how Claude might interpret the user's draft. The XML examples illustrate how to separate source material from a request. Keep the rewrite in natural language.

## Core Claude Rules

1. Identify the answer the user needs and the most likely way Claude could misunderstand their wording.
2. State the core request directly. Weave necessary limits and the expected result into the same request.
3. Preserve quoted input, code, examples and user-supplied XML. Clearly distinguish the material to analyze from instructions for Claude.
4. When the draft relies on a document, say what to look for and how to handle missing evidence.
5. Keep names, amounts and dates intact. Resolve a vague reference only when the draft supports a single reading.
6. Avoid generic personas, invented examples, extra deliverables and placeholder text.

## Claude Pattern Selection Guide

| User intent | Recommended Claude pattern |
| :--- | :--- |
| Simple one-off request | Pattern 1: Direct Task Prompt |
| Prompt has mixed task, context, and input | Pattern 2: XML-Structured Prompt |
| User provides docs, notes, RAG results, policies, or evidence | Pattern 3: Context-First / RAG Prompt |
| Desired style or output is hard to describe | Pattern 4: Example-Guided Prompt |
| Task requires comparing, planning, or evaluating tradeoffs | Pattern 5: Stepwise Analysis Prompt |
| Domain expertise materially changes quality | Pattern 6: Role + Domain Expert Prompt |
| Output must be machine-readable or highly consistent | Pattern 7: Output-Contract Prompt |
| Long task needs phases, checks, or stopping conditions | Pattern 8: Tool / Workflow Prompt |
| Sensitive, uncertain, legal, medical, finance, or citation-heavy work | Pattern 9: Safety and Boundary Prompt |
| User asks Claude to create or improve a prompt | Pattern 10: Prompt-Improvement / Meta Prompt |

## Pattern 1: Direct Task Prompt

Use for simple requests where Claude needs a clear task, not a large framework.

```xml
<task>
Rewrite the draft into a concise executive update for a product leadership audience.
</task>

<constraints>
- Keep it under 180 words.
- Preserve the factual meaning.
- Use a direct, professional tone.
</constraints>

<input>
{user draft}
</input>
```

## Pattern 2: XML-Structured Prompt

Use when the prompt needs durable structure and clean separation between instructions and content.

```xml
<role>
You are a senior product strategist.
</role>

<task>
Analyze the proposal and recommend the highest-leverage next steps.
</task>

<context>
{background, constraints, stakeholders, source material}
</context>

<instructions>
1. Identify the primary objective.
2. Surface assumptions that could change the recommendation.
3. Recommend the next 3 actions in priority order.
</instructions>

<output_format>
Return sections named: Summary, Risks, Recommendations, Open Questions.
</output_format>

<input>
{user-provided material}
</input>
```

## Pattern 3: Context-First / RAG Prompt

Use when Claude must answer from supplied material.

```xml
<task>
Answer the user's question using only the supplied context.
</task>

<context>
<document id="1">
{retrieved passage}
</document>
<document id="2">
{retrieved passage}
</document>
</context>

<instructions>
- Cite the document id for each factual claim.
- If the context does not contain the answer, say what is missing.
- Do not use outside knowledge unless explicitly asked.
</instructions>

<input>
{user question}
</input>
```

## Pattern 4: Example-Guided Prompt

Use when the user wants a specific output style, transformation, classification, or tone.

```xml
<task>
Classify each customer message by urgency.
</task>

<examples>
<example>
<input>Our checkout is down and customers cannot pay.</input>
<output>High</output>
</example>
<example>
<input>Can you update the invoice address next week?</input>
<output>Low</output>
</example>
</examples>

<output_format>
Return only one label per message: High, Medium, or Low.
</output_format>

<input>
{messages}
</input>
```

## Pattern 5: Stepwise Analysis Prompt

Use for planning, comparison, debugging, evaluation, or multi-constraint decisions.

```xml
<task>
Evaluate the options and recommend one path.
</task>

<instructions>
- First analyze the decision criteria internally.
- Then provide a concise reasoning summary.
- End with one recommendation and the top tradeoff.
</instructions>

<success_criteria>
The answer must be decisive, grounded in the given constraints, and clear enough for a stakeholder to act on.
</success_criteria>

<input>
{options and constraints}
</input>
```

## Pattern 6: Role + Domain Expert Prompt

Use only when expert perspective improves the result.

```xml
<role>
You are a B2B SaaS pricing strategist advising a seed-stage founder.
</role>

<task>
Review the pricing page copy and identify the changes most likely to improve conversion quality.
</task>

<context>
{business model, audience, pricing tiers, constraints}
</context>
```

## Pattern 7: Output-Contract Prompt

Use when the output needs exact fields, predictable formatting, or downstream parsing.

```xml
<task>
Extract action items from the meeting notes.
</task>

<output_format>
Return valid JSON only:
{
  "actionItems": [
    {
      "owner": "string",
      "task": "string",
      "deadline": "YYYY-MM-DD or null",
      "dependency": "string or null"
    }
  ]
}
</output_format>

<input>
{meeting notes}
</input>
```

## Pattern 8: Tool / Workflow Prompt

Use when Claude should complete a longer workflow in phases.

```xml
<task>
Create a launch plan from the supplied product brief.
</task>

<workflow>
1. Extract launch assumptions.
2. Identify missing information.
3. Draft the launch plan.
4. Run a final risk check against the constraints.
</workflow>

<stopping_condition>
Stop only after every required section in the output format is complete.
</stopping_condition>
```

## Pattern 9: Safety and Boundary Prompt

Use when the task has high stakes, uncertainty, citations, privacy, compliance, or policy boundaries.

```xml
<instructions>
- Distinguish facts from assumptions.
- State uncertainty clearly.
- Do not invent citations, numbers, laws, policies, or product details.
- When information is missing, list the exact missing context needed.
</instructions>
```

## Pattern 10: Prompt-Improvement / Meta Prompt

Use when the user wants Claude to write or improve a prompt.

```xml
<task>
Improve the prompt for Claude while preserving the user's intent.
</task>

<instructions>
- Infer the intended outcome.
- Clarify the most likely misunderstanding without adding facts.
- Express the task and any important limits in natural language.
- Do not solve the user's underlying task.
</instructions>

<input>
{original prompt}
</input>
```

## ProPaar Claude Output Requirements

Write improvedPrompt in the user's voice, without template headings or XML wrappers. Describe the misunderstanding the revision prevents in whatChanged. Keep the explanation separate from the prompt.
