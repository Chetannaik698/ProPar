// The short descriptions let the model recognize implicit or multilingual requests.
// Only the most relevant entries get their longer guidance and example expanded.
interface Skill {
  id: string;
  label: string;
  description: string;
  signals: RegExp[];
  guidance: string;
  example: string;
}

export const skills: Skill[] = [
  {
    id: 'coding',
    label: 'Coding',
    description: 'Build, debug, review or explain software. Preserve the stack and expected behavior. Request a way to verify changes.',
    signals: [
      /\b(coding|programming|debug(?:ging)?|refactor(?:ing)?|codebase|source code|code review|unit tests?|regression tests?|bug fixes?|fix (?:a |the |this )?bug)\b/i,
      /\b(?:write|generate|fix|review|explain|optimize|run|implement|change|my|this|the)\s+(?:(?:me|a|the|some|my|this)\s+)?code\b(?! (?:of|for entry))/i,
      /\b(python|typescript|javascript|java|rust|golang|php|kotlin|sql|node\.?js|next\.?js|react(?:js|\.js)?(?!(?:ing)? to\b)|vue\.?js|django|flutter|spring boot|pandas|docker|kubernetes)\b|\bc(?:\+\+|#)(?!\w)/i,
      /\b(api|apis|backend|frontend|full[ -]?stack|web app|stack trace|traceback|typeerror|syntaxerror|nullpointerexception|runtime error|compiler|regex|dependency conflict)\b/i,
      /\b(build|create|develop|implement|make|fix|deploy)\b.{0,50}\b(app|website|function|script|component|endpoint|plugin|database|algorithm|extension)\b/i,
      /(?:=>\s*\{|\b(?:const|let|var)\s+\w+\s*=|\b(?:def|function)\s+\w+\s*\(|\bSELECT\b.{1,120}\bFROM\b)/i,
    ],
    guidance: 'For bugs, retain the exact error, reproduction steps and expected versus actual result. Ask for a minimal fix, the cause and a regression test. For builds, specify interfaces, inputs, failure cases and acceptance checks. For explanations, match the learner and trace a small example. Preserve supplied snippets and compatibility constraints. Never assume access to files, credentials or a runtime.',
    example: '“My React form submits twice” → “Identify what triggers each submission, propose the smallest compatible fix and show a test that one click sends one request.”',
  },
  {
    id: 'legal',
    label: 'Legal',
    description: 'Legal rights, obligations, compliance and document review. Establish jurisdiction and relevant dates, distinguish facts from interpretation and request verifiable primary sources.',
    signals: [
      /\b(law|laws|legal|illegal|lawful|unlawful|lawyer|attorney|legislation|statutes?|jurisdiction|case law|lawsuits?|litigation|sue|suing|court order|legalese)\b/i,
      /\b(contracts?|clauses?|nda|non.disclosure|non.compete|terms of (?:service|use)|privacy policy|lease|tenancy|evict(?:ed|ion)?|landlord|tenant rights|severance agreement)\b/i,
      /\b(gdpr|ccpa|hipaa|dpdp|regulatory|regulations?|copyright|patents?|trademarks?|intellectual property|liability|indemnity|enforceable|breach of contract|consumer rights)\b/i,
    ],
    guidance: 'For a real dispute, identify the parties’ roles, timeline, desired outcome and governing location only when material. Never guess applicable law, deadlines or citations. For documents, anchor each issue to the supplied wording, distinguish obligations from negotiation options and flag points for a qualified local lawyer. Request current official authority with dates and explicit uncertainty where verification is unavailable. Keep general definitions simple.',
    example: '“Can I leave my lease early?” → Clarify the jurisdiction and relevant lease wording. Request an explanation of notice, potential costs and unresolved facts, with sources for each rule.',
  },
  {
    id: 'data',
    label: 'Data analysis',
    description: 'Analyze datasets and metrics. Define units, time window, comparison baseline and validation checks.',
    signals: [
      /\b(dataset|csv|spreadsheet|pivot table|data analysis|dataframe|regression analysis|correlation|statistical significance|a\/b test)\b/i,
      /\b(analy[sz]e|visuali[sz]e|plot|chart|compare|forecast|calculate)\b.{0,45}\b(data|trends|metrics|sales|revenue|churn|retention|conversion|results|growth)\b/i,
    ],
    guidance: 'Identify the decision, row meaning, fields, denominator and relevant segments. Ask for missing-value and duplicate checks, reproducible steps and uncertainty appropriate to the data. Keep observed associations separate from causal claims. Never invent rows or results.',
    example: '“Compare churn” → “Define the eligible customers per period, show churn by cohort and flag incomplete follow-up.”',
  },
  {
    id: 'education',
    label: 'Education',
    description: 'Teach a concept or plan learning. Match the learner’s level, illustrate the idea and check understanding. Use research only for evidence gathering.',
    signals: [
      /\b(lesson plan|study plan|teach me|tutor me|practice questions|school students?|classroom|grader|grade \d+|class \d+|syllabus|quiz me)\b/i,
      /\b(explain|teach|learn)\b.{0,70}\b(beginners?|student|children|kids?|year[ -]old|simple terms)\b/i,
    ],
    guidance: 'Identify what the learner should be able to do. Build from familiar concepts to one worked example, address a likely misconception and include a quick understanding check when appropriate. Respect the requested depth and any preference for hints.',
    example: '“Teach fractions to a child” → “Use slices of the same pizza to show equivalent fractions, then give one comparison to try.”',
  },
  {
    id: 'research',
    label: 'Research',
    description: 'Investigate evidence or verify claims. Set scope and recency, request traceable sources and identify contradictory evidence.',
    signals: [
      /\b(research|literature review|peer.reviewed|systematic review|meta.analysis|fact.check|academic papers?|scientific studies|cite sources|primary sources)\b/i,
      /\b(find|compare|summari[sz]e|evaluate|review)\b.{0,40}\b(evidence|studies|papers|sources)\b/i,
    ],
    guidance: 'Frame an answerable question and include relevant population, date range and inclusion criteria. Request linked sources near each claim, methods, limitations and a distinction between evidence and inference. If sources cannot be accessed, request gaps or a search plan instead of fabricated citations.',
    example: '“Research remote work” → “Compare how studies measure productivity, identify confounders and explain where findings disagree.”',
  },
  {
    id: 'career',
    label: 'Career',
    description: 'Applications, interviews and career development. Connect a specific role to truthful evidence of relevant experience.',
    signals: [
      /\b(résumé|resume(?! (?:the|my|our|this|work|from)\b)|cv|cover letter|job (?:application|interview|description|search|offer)|hiring manager|recruiter|salary negotiation|career change)\b/i,
      /\b(apply|applying|interview prep)\b.{0,35}\b(job|role|position|internship)\b/i,
    ],
    guidance: 'Use the target role, seniority and actual accomplishments to choose relevant examples. Preserve the applicant’s voice and distinguish personal contribution from team results. Ask for missing evidence only where it changes the claim. Never invent achievements, employers or metrics.',
    example: '“Improve my CV” → “Prioritize the role’s requirements and rewrite each matching bullet with the action and documented outcome.”',
  },
  {
    id: 'marketing',
    label: 'Marketing',
    description: 'Campaigns, positioning and promotional copy. Connect an audience need to an offer, evidence and a clear action.',
    signals: [
      /\b(marketing|campaign|ad copy|copywriting|seo|landing page|brand positioning|product launch|social media strategy|content calendar|advertising|target audience)\b/i,
    ],
    guidance: 'Adapt to the channel, audience awareness and brand voice. Tie the value proposition to a concrete benefit and credible proof. For plans, identify the conversion event and a measurable way to compare variants. Avoid manufactured urgency or testimonials.',
    example: '“Promote my workshop” → “Show whom it helps, what they will practice and how to register.”',
  },
  {
    id: 'business',
    label: 'Business strategy',
    description: 'Business planning, product strategy and decisions. Compare options against constraints, costs, risks and success measures.',
    signals: [
      /\b(startup|business (?:plan|model|strategy|idea|case)|pricing strategy|product roadmap|market entry|go.to.market|unit economics|competitive analysis|product strategy|pitch deck|saas)\b/i,
    ],
    guidance: 'Clarify the customer problem, decision owner, stage, resources and time horizon as relevant. Separate assumptions from known inputs, ask for alternatives with tradeoffs and specify a small experiment to test the riskiest assumption.',
    example: '“Plan my startup” → “Identify the first customer segment and propose a demand test with a clear go or stop criterion.”',
  },
];
