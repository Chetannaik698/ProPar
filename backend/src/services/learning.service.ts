import { User } from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import type { LearningRating, LearningReason } from './style.service.js';
import { LEARNING_WINDOW } from './style.service.js';

export async function recordLearningFeedback(
  userId: string,
  requestId: string,
  rating: LearningRating,
  reason?: LearningReason,
): Promise<{ alreadyRecorded: boolean }> {
  const user = await User.findById(userId).select('styleVersion reviews');
  if (!user) throw new AppError('Sign in to ProPaar to save feedback.', 401, true, 'AUTH_REQUIRED');
  if (!user.styleVersion) {
    throw new AppError('Turn on Learn from my usage to teach ProPaar from feedback.', 403, true, 'LEARNING_DISABLED');
  }

  const review = user.reviews.find((entry) => entry.requestId === requestId && entry.completedAt);
  if (!review) throw new AppError('This review is no longer available for feedback.', 404, true, 'REVIEW_NOT_FOUND');
  if (!['chatgpt', 'claude', 'gemini'].includes(review.platform)) {
    throw new AppError('Learning feedback is available for AI prompt reviews.', 400, true, 'PLATFORM_NOT_SUPPORTED');
  }
  if (review.feedbackRating) {
    if (review.feedbackRating === rating && review.feedbackReason === reason) return { alreadyRecorded: true };
    throw new AppError('Feedback was already saved for this review.', 409, true, 'FEEDBACK_ALREADY_SAVED');
  }

  const learningSample = {
    rating,
    ...(reason ? { reason } : {}),
    platform: review.platform,
    tags: rating === 'helpful' ? (review.styleTags ?? []) : [],
  };
  const setFields: Record<string, unknown> = {
    'reviews.$.feedbackRating': rating,
  };
  if (reason) setFields['reviews.$.feedbackReason'] = reason;

  const result = await User.updateOne({
    _id: userId,
    styleVersion: user.styleVersion,
    reviews: {
      $elemMatch: {
        requestId,
        completedAt: { $exists: true },
        feedbackRating: { $exists: false },
      },
    },
  }, {
    $set: setFields,
    $unset: { 'reviews.$.styleTags': 1 },
    $push: { learningSamples: { $each: [learningSample], $slice: -LEARNING_WINDOW } },
  }, { runValidators: true });

  if (result.modifiedCount === 1) return { alreadyRecorded: false };

  const latest = await User.findOne({ _id: userId, 'reviews.requestId': requestId })
    .select('styleVersion reviews');
  const latestReview = latest?.reviews.find((entry) => entry.requestId === requestId);
  if (latestReview?.feedbackRating === rating && latestReview.feedbackReason === reason) {
    return { alreadyRecorded: true };
  }
  if (!latest?.styleVersion) {
    throw new AppError('Turn on Learn from my usage to teach ProPaar from feedback.', 403, true, 'LEARNING_DISABLED');
  }
  throw new AppError('Feedback was already saved for this review.', 409, true, 'FEEDBACK_ALREADY_SAVED');
}
