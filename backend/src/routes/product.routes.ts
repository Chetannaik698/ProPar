import { randomUUID } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { CATEGORIES, Feedback } from '../models/Feedback.js';
import { User } from '../models/User.js';
import { isOwner, ownerOverview } from '../services/owner.service.js';
import { summarizeStyle } from '../services/style.service.js';
import { answerHelp, helpRequest } from '../services/help.service.js';
import { submitLearningFeedback } from '../controllers/learning.controller.js';

export const productRoutes = Router();

// Bound anonymous AI spend per worker, including requests from rotating addresses.
function perMinute(limit: number, total: number): RequestHandler {
  const counts = new Map<string, number>();
  let windowEnd = 0;
  let used = 0;
  return (req, res, next) => {
    if (Date.now() >= windowEnd) {
      counts.clear();
      used = 0;
      windowEnd = Date.now() + 60000;
    }
    const key = req.user?.userId ?? req.ip ?? 'unknown';
    const count = counts.get(key) ?? 0;
    if (count >= limit || used >= total) {
      res.set('Retry-After', String(Math.ceil((windowEnd - Date.now()) / 1000)));
      res.status(429).json({ message: 'Please wait a minute before trying again.' });
      return;
    }
    counts.set(key, count + 1);
    used++;
    next();
  };
}

const jsonOnly: RequestHandler = (req, res, next) => {
  if (!req.is('application/json')) {
    res.sendStatus(415);
    return;
  }
  next();
};

productRoutes.post('/help', jsonOnly, perMinute(12, 60), asyncHandler(async (req, res) => {
  const input = helpRequest.safeParse(req.body);
  if (!input.success) throw new AppError('Enter a short product question.', 400);
  res.set('Cache-Control', 'no-store').json(await answerHelp(input.data));
}));

productRoutes.post('/feedback', requireAuth, jsonOnly, perMinute(4, 100), asyncHandler(async (req, res) => {
  const input = z.object({
    rating: z.number().int().min(1).max(5), category: z.enum(CATEGORIES),
    message: z.string().trim().min(1).max(1200),
  }).strict().safeParse(req.body);
  if (!input.success) throw new AppError('Include a category, rating and message.', 400);
  const user = await User.findById(req.user?.userId).select('name');
  if (!user) throw new AppError('Sign in to send feedback.', 401);
  await Feedback.create({ ...input.data, author: user._id, name: user.name });
  res.status(201).json({ sent: true });
}));

productRoutes.put('/style', requireAuth, jsonOnly, asyncHandler(async (req, res) => {
  const input = z.object({ action: z.enum(['enable', 'disable', 'reset']) }).strict().safeParse(req.body);
  if (!input.success) throw new AppError('Choose a style setting.', 400);
  const { action } = input.data;
  const filter = {
    _id: req.user?.userId,
    ...(action === 'enable' ? { styleVersion: null } : {}),
    ...(action === 'reset' ? { styleVersion: { $type: 'string' } } : {}),
  };
  const update = {
    $set: { styleVersion: action === 'disable' ? null : randomUUID(), styleSamples: [], learningSamples: [] },
    $unset: {
      'reviews.$[].styleTags': 1,
      'reviews.$[].feedbackRating': 1,
      'reviews.$[].feedbackReason': 1,
    },
  };
  const user = await User.findOneAndUpdate(filter, update, { new: true, projection: { styleVersion: 1, styleSamples: 1, learningSamples: 1 } });
  if (!user) throw new AppError('Refresh your account and try again.', 409);
  res.set('Cache-Control', 'no-store').json(summarizeStyle(user));
}));

productRoutes.post('/learning-feedback', requireAuth, jsonOnly, perMinute(15, 100), asyncHandler(submitLearningFeedback));

productRoutes.get('/owner', requireAuth, asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const session = req.user;
  if (!session?.googleVerified || !isOwner(session, await User.findById(session.userId).select('isEmailVerified email'))) {
    throw new AppError('Owner access required.', 403, true, 'OWNER_ONLY');
  }
  const query = z.object({
    days: z.enum(['7', '30']).default('7'),
    page: z.coerce.number().int().min(1).max(100000).default(1),
  }).strict().safeParse(req.query);
  if (!query.success) throw new AppError('Invalid date range or page.', 400);
  res.json(await ownerOverview(Number(query.data.days), query.data.page));
}));
