import { z } from 'zod';
import { ANALYSIS_PLATFORMS } from '../types/analysis.types.js';

const clarificationAnswerSchema = z.object({
  question: z.string().trim().min(1).max(1000).optional(),
  questionId: z
    .string()
    .trim()
    .min(1, { message: 'Question id is required.' })
    .max(120, { message: 'Question id must be no more than 120 characters long.' }),
  answer: z
    .string()
    .trim()
    .min(1, { message: 'Answer is required.' })
    .max(4000, { message: 'Answer must be no more than 4000 characters long.' }),
});

const historyItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(10000),
});

export const analysisRequestSchema = z.object({
  platform: z.enum(ANALYSIS_PLATFORMS).default('chatgpt'),
  prompt: z
    .string()
    .trim()
    .min(3, { message: 'Prompt must be at least 3 characters long.' })
    .max(10000, { message: 'Prompt must be no more than 10000 characters long.' })
    .refine((value) => value.length > 0, { message: 'Prompt cannot be empty.' }),
  clarificationAnswers: z.array(clarificationAnswerSchema).max(5).optional(),
  // Extension 0.5.1 appended the draft and sometimes the result to six prior messages.
  history: z.array(historyItemSchema).max(8).optional(),
}).transform((input, context) => {
  const history = input.history ?? [];
  const index = history.findIndex(item => item.role === 'user' && item.content === input.prompt);
  const prior = index < 0 ? history : history.slice(0, index);
  if (prior.length > 6) {
    context.addIssue({ code: 'custom', path: ['history'], message: 'Send at most six previous messages.' });
    return z.NEVER;
  }
  return { ...input, history: prior };
});

export type AnalysisRequestSchema = z.infer<typeof analysisRequestSchema>;
