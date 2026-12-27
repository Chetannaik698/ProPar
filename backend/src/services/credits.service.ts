import { User, type ReviewRecord } from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { styleSample } from './style.service.js';
import type { PlatformId } from '../types/analysis.types.js';

export const REVIEW_LIMIT = 10;
const UNLIMITED_REVIEW_HISTORY = 1000;
const UNLIMITED_CREDIT_EMAILS = new Set(['chetannaik11145@gmail.com']);
const RESERVATION_MS = 5 * 60 * 1000;

export function hasUnlimitedCredits(email?: string): boolean {
  return UNLIMITED_CREDIT_EMAILS.has(email?.trim().toLowerCase() ?? '');
}

export function summarizeUsage(reviews: ReviewRecord[] = [], email?: string) {
  const unlimited = hasUnlimitedCredits(email);
  const activity = reviews.flatMap(({ completedAt, platform, score }) =>
    completedAt && typeof score === 'number' ? [{ completedAt, platform, score }] : []
  ).sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
  const used = activity.length;
  return {
    total: REVIEW_LIMIT,
    used,
    remaining: unlimited ? REVIEW_LIMIT : Math.max(0, REVIEW_LIMIT - used),
    ...(unlimited ? { unlimited: true } : {}),
    averageScore: used ? Math.round(activity.reduce((sum, entry) => sum + entry.score, 0) / used) : null,
    activity,
  };
}

// Reserve a slot on the account in one conditional write, even across API workers.
// A short lease recovers unfinished work after a worker restart.
export async function reserveReview(userId: string, requestId: string, platform: PlatformId) {
  const now = new Date();
  await User.updateOne({ _id: userId, 'reviews.expiresAt': { $lte: now } }, {
    $pull: { reviews: { expiresAt: { $lte: now }, completedAt: { $exists: false } } },
  });
  const account = await User.findById(userId).select('email');
  if (!account) throw new AppError('Sign in to ProPaar to review a draft.', 401, true, 'AUTH_REQUIRED');
  const unlimited = hasUnlimitedCredits(account.email);
  const reservation = { requestId, platform, expiresAt: new Date(now.getTime() + RESERVATION_MS) };
  const reviewPush = unlimited
    ? { $each: [reservation], $slice: -UNLIMITED_REVIEW_HISTORY }
    : reservation;
  const result = await User.findOneAndUpdate({
    _id: userId,
    ...(!unlimited ? { [`reviews.${REVIEW_LIMIT - 1}`]: { $exists: false } } : {}),
    'reviews.requestId': { $ne: requestId },
  }, {
    $push: { reviews: reviewPush },
  }, { projection: { styleVersion: 1, styleSamples: 1, learningSamples: 1 } });
  if (result) return result;
  const user = await User.findById(userId).select('email reviews');
  if (!user) throw new AppError('Sign in to ProPaar to review a draft.', 401, true, 'AUTH_REQUIRED');
  if (user.reviews.some((entry) => entry.requestId === requestId)) {
    throw new AppError('This review has already started. Check your dashboard.', 409, true, 'DUPLICATE_REVIEW');
  }
  if (!hasUnlimitedCredits(user.email) && summarizeUsage(user.reviews, user.email).remaining === 0) {
    throw new AppError('You have used all 10 review credits.', 403, true, 'CREDITS_EXHAUSTED');
  }
  throw new AppError('Your remaining credits are in use. Wait for the current review to finish.', 409, true, 'REVIEW_PENDING');
}

export async function releaseReview(userId: string, requestId: string) {
  await User.updateOne({ _id: userId }, {
    $pull: { reviews: { requestId, completedAt: { $exists: false } } },
  });
}

export async function completeReview(userId: string, requestId: string, score: number, tags: string[] = []) {
  const user = await User.findOneAndUpdate({
    _id: userId,
    reviews: { $elemMatch: { requestId, completedAt: { $exists: false } } },
  }, {
    $set: {
      'reviews.$.score': score,
      'reviews.$.completedAt': new Date(),
      'reviews.$.styleTags': styleSample(tags).tags,
    },
    $unset: { 'reviews.$.expiresAt': 1 },
  }, { new: true, runValidators: true, projection: { reviews: 1, email: 1 } });
  if (!user) throw new AppError('This review expired. Please retry.', 409, true, 'REVIEW_EXPIRED');
  return summarizeUsage(user.reviews, user.email).remaining;
}
