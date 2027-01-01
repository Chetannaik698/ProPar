# Domain skills

ProPaar uses skills to improve a draft before the user sends it. For example, “My form submits twice” can become a request to isolate the duplicate trigger, keep the existing API and verify that a single click produces one request. “Can I end this lease early?” may first need the jurisdiction and the relevant lease text.

## How selection works

1. [The router](src/skills/router.ts) scores distinct groups of signals in the draft and clarification answers. A follow-up with no direct match can use the previous user turn. When Learn from my usage is enabled, the extension also sends up to six recent messages from the currently open ChatGPT, Claude, or Gemini conversation. It does not read other chat threads or the user's full history.
2. The system message includes brief descriptions of all skills and detailed guidance and examples for up to two matches. Platform and general knowledge retrieval runs independently. Draft text and clarification replies stay in the user message.
3. In the same analysis call, the model chooses skills by meaning and can reject incidental matches. It can use the short guidance for a skill the local rules missed. For a general request, it can choose none. The model applies the context to the questions or improved draft. Gmail still produces an email and LinkedIn a post.
4. The API returns up to two display names in `analysis.skills`. Only known IDs map to labels. If the model omits the field, the server uses the local shortlist. An explicit empty selection stays empty. The extension keeps these labels outside the text it inserts or copies.

| Skill | What it adds when relevant |
| --- | --- |
| Coding | Environment, reproduction, expected behavior and tests |
| Legal | Jurisdiction, dates, document wording, sources and uncertainty |
| Data analysis | Units, definitions, baselines and data checks |
| Education | Learner level, worked examples and understanding checks |
| Research | Scope, evidence quality, sources and disagreement |
| Career | Target role and evidence of contributions |
| Marketing | Audience, offer, channel and action |
| Business strategy | Decision criteria, tradeoffs and assumptions to test |

These guides are curated prompt instructions. The opt-in account learning profile stores closed-set style tags and feedback categories, not prompt or response text; later reviews can use those signals. This adapts the request sent to the LLM but does not update model weights, fetch current law or perform web research at runtime. Local signals mainly recognize English. Review the actual draft before relying on a high-stakes output.

## Adding a skill

Add an entry to [the catalog](src/skills/catalog.ts) with a unique ID, display label, a self-contained summary, non-global signal patterns, conditional guidance and one example. Add positive, ambiguous and mixed cases in [the routing tests](test/skills.test.mjs). Run `npm test` in both `backend` and `extension`. The API suite captures provider requests with a fixture. For model evaluations, inspect the skill names, actual rewrite and clarification behavior independently.

## Design references

- [Agent Skills specification](https://agentskills.io/specification) informed the split between compact descriptions and expanded instructions.
- [OpenAI prompt engineering](https://developers.openai.com/api/docs/guides/prompt-engineering), [Anthropic prompting practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices) and [Gemini prompting strategies](https://ai.google.dev/gemini-api/docs/prompting-strategies) informed how the guides separate context, examples and output requirements.
- [Codex best practices](https://developers.openai.com/codex/learn/best-practices) informed the coding checks. [Cornell Legal Information Institute](https://www.law.cornell.edu/wex/jurisdiction) provides background on why jurisdiction matters.
- [OpenAI evaluation practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices) informed the edge cases. [OWASP on prompt injection](https://genai.owasp.org/llm2026/llm012026-prompt-injection/) informed the separation of trusted instructions and draft data.
