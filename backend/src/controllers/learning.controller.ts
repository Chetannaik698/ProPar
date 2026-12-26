import { z } from 'zod';
import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { recordLearningFeedback } from '../services/learning.service.js';
import { LEARNING_REASONS } from '../services/style.service.js';

const feedbackRequest = z.object({
  requestId: z.string().uuid(),
  rating: z.enum(['helpful', 'needs_work']),
  reason: z.enum(LEARNING_REASONS).optional(),
}).strict().superRefine((value, context) => {
  if (value.rating === 'needs_work' && !value.reason) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['reason'], message: 'Choose what should improve.' });
  }
  if (value.rating === 'helpful' && value.reason) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['reason'], message: 'A helpful rating does not need a correction reason.' });
  }
});

export async function submitLearningFeedback(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Sign in to ProPaar.', 401, true, 'AUTH_REQUIRED');
  const input = feedbackRequest.safeParse(req.body);
  if (!input.success) {
    throw new AppError(input.error.issues.map((issue) => issue.message).join('; '), 400, true, 'VALIDATION_ERROR');
  }

  const result = await recordLearningFeedback(
    req.user.userId,
    input.data.requestId,
    input.data.rating,
    input.data.reason,
  );
  res.set('Cache-Control', 'private, no-store').status(201).json({ saved: true, ...result });
}
