export const TRAITS = [
  'concise', 'detailed', 'conversational', 'professional', 'direct', 'warm',
  'plain language', 'technical', 'examples', 'step by step', 'comparisons',
] as const;

export type StyleSample = { tags: string[] };
export type StyleState = { styleVersion?: string | null; styleSamples?: StyleSample[] };
export const STYLE_WINDOW = 6;

// Only closed-set traits can persist or be reused in another review. Weight
// recent observations more heavily so a change of style can displace a habit.
export function summarizeStyle(state: StyleState) {
  const enabled = Boolean(state.styleVersion);
  const samples = enabled ? (state.styleSamples ?? []).slice(-STYLE_WINDOW) : [];
  const ranked = TRAITS.map(trait => {
    let count = 0;
    let weight = 0;
    samples.forEach(({ tags }, index) => {
      if (tags.includes(trait)) {
        count++;
        weight += index + 1;
      }
    });
    return { trait, count, weight };
  }).filter(item => item.count >= 2).sort((a, b) => b.weight - a.weight);
  const opposites = [['concise', 'detailed'], ['conversational', 'professional'], ['plain language', 'technical']];
  const traits: string[] = [];
  for (const { trait } of ranked) {
    if (opposites.some(group => group.includes(trait) && traits.some(t => group.includes(t)))) continue;
    traits.push(trait);
    if (traits.length === 3) break;
  }
  return { enabled, samples: samples.length, traits };
}

export function styleGuidance(state: StyleState): string {
  const { enabled, traits } = summarizeStyle(state);
  if (!enabled) return '';
  return [
    'Include one additional JSON field styleTags, an array of up to four exact values chosen from ' + TRAITS.join(', ') + '.',
    'Identify only the style of the current user’s own wording and explicit positive preferences in this draft, clarification answers, and USER messages in supplied conversation history, in any language. Ignore assistant messages, quoted text, code, mistakes, negated preferences, prior stored habits and your rewrite. Use [] if unclear.',
    traits.length ? 'For improvedPrompt, the user often prefers ' + traits.join(', ') + '. Use those preferences only where they fit. The current request, language, facts and task always take priority. Do not add new requirements, announce preferences or copy prior content.' : '',
  ].filter(Boolean).join('\n');
}

export function styleSample(values: string[] = []): StyleSample {
  return { tags: TRAITS.filter(tag => values.includes(tag)).slice(0, 4) };
}
