import type { PlatformId } from '../types/analysis.types.js';

export const TRAITS = [
  'concise', 'detailed', 'conversational', 'professional', 'direct', 'warm',
  'plain language', 'technical', 'examples', 'step by step', 'comparisons',
] as const;

export const LEARNING_REASONS = [
  'too_long', 'too_short', 'missed_requirement', 'added_details', 'tone_mismatch', 'format_mismatch',
] as const;

export type LearningReason = (typeof LEARNING_REASONS)[number];
export type LearningRating = 'helpful' | 'needs_work';
export type StyleSample = { tags: string[] };
export type LearningSample = {
  rating: LearningRating;
  reason?: LearningReason;
  platform: PlatformId;
  tags: string[];
};
export type StyleState = {
  styleVersion?: string | null;
  styleSamples?: StyleSample[];
  learningSamples?: LearningSample[];
};

export const STYLE_WINDOW = 6;
export const LEARNING_WINDOW = 40;

const correctionGuidance: Record<LearningReason, string> = {
  too_long: 'Prefer concise improved prompts while preserving every detail needed for correctness.',
  too_short: 'Add enough task-specific context and constraints for the receiving model to act correctly.',
  missed_requirement: 'Carry every stated requirement into the improved prompt and check that none were dropped.',
  added_details: 'Do not add objectives, assumptions, examples, or deliverables the user did not request.',
  tone_mismatch: 'Preserve the user’s voice and avoid imposing a generic tone.',
  format_mismatch: 'Follow the user’s requested output format and do not invent another one.',
};

// Only closed-set traits and feedback categories can persist. Recent explicit
// helpful ratings reinforce observed style tags; negative ratings store a reason,
// never the draft or generated prompt text.
export function summarizeStyle(state: StyleState) {
  const enabled = Boolean(state.styleVersion);
  const samples = enabled ? (state.styleSamples ?? []).slice(-STYLE_WINDOW) : [];
  const feedbackSamples = enabled ? (state.learningSamples ?? []).slice(-LEARNING_WINDOW) : [];
  const helpfulSamples = feedbackSamples.filter((sample) => sample.rating === 'helpful' && sample.tags.length > 0);
  const ranked = TRAITS.map((trait) => {
    let count = 0;
    let weight = 0;
    samples.forEach(({ tags }, index) => {
      if (tags.includes(trait)) {
        count += 1;
        weight += index + 1;
      }
    });
    helpfulSamples.forEach(({ tags }, index) => {
      if (tags.includes(trait)) {
        count += 1;
        weight += samples.length + index + 1;
      }
    });
    return { trait, count, weight };
  }).filter((item) => item.count >= 2).sort((a, b) => b.weight - a.weight);
  const opposites = [['concise', 'detailed'], ['conversational', 'professional'], ['plain language', 'technical']];
  const traits: string[] = [];
  for (const { trait } of ranked) {
    if (opposites.some((group) => group.includes(trait) && traits.some((value) => group.includes(value)))) continue;
    traits.push(trait);
    if (traits.length === 3) break;
  }

  const corrections = LEARNING_REASONS.map((reason) => ({
    reason,
    count: feedbackSamples.filter((sample) => sample.rating === 'needs_work' && sample.reason === reason).length,
    weight: feedbackSamples.reduce((total, sample, index) =>
      total + (sample.rating === 'needs_work' && sample.reason === reason ? index + 1 : 0), 0),
  })).filter((item) => item.count > 0).sort((a, b) => b.weight - a.weight);

  return { enabled, samples: samples.length, feedbackCount: feedbackSamples.length, traits, corrections };
}

export function styleGuidance(state: StyleState): string {
  const { enabled, traits, corrections } = summarizeStyle(state);
  if (!enabled) return '';
  return [
    'Include one additional JSON field styleTags, an array of up to four exact values chosen from ' + TRAITS.join(', ') + '.',
    'Identify only the style of the current user’s own wording and explicit positive preferences in this draft, clarification answers, and USER messages in supplied conversation history, in any language. Ignore assistant messages, quoted text, code, mistakes, negated preferences, prior stored habits and your rewrite. Use [] if unclear.',
    traits.length ? 'The user’s recurring style preferences are ' + traits.join(', ') + '. Apply them only when they fit the current task; the current request, language, facts, and format always take priority.' : '',
    corrections.length ? 'Use this explicit feedback from earlier reviews as guidance, while following the current request first: ' + corrections.slice(0, 3).map(({ reason, count }) => `${correctionGuidance[reason]} (selected ${count} time${count === 1 ? '' : 's'})`).join(' ') : '',
  ].filter(Boolean).join('\n');
}

export function styleSample(values: string[] = []): StyleSample {
  return { tags: TRAITS.filter((tag) => values.includes(tag)).slice(0, 4) };
}
