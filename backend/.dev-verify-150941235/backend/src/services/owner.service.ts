import { User } from '../models/User.js';
import { Feedback } from '../models/Feedback.js';

const OWNER_EMAIL = 'chetannaik1145@gmail.com';

export function isOwner(
  session: { email: string; googleVerified?: boolean },
  account: { email: string; isEmailVerified: boolean } | null
): boolean {
  return session.googleVerified === true && session.email === OWNER_EMAIL &&
    account?.email === OWNER_EMAIL && account.isEmailVerified === true;
}

interface Activity {
  totals: { reviews: number; active: number; average: number }[];
  trend: { _id: string; active: number; reviews: number }[];
  platforms: { _id: string; count: number }[];
}

const DAY = 86400000;
const PER_PAGE = 8;

export async function ownerOverview(days: number, page: number, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start = new Date(today - (days - 1) * DAY);
  const [registered, signups, [activity], feedbackCount, feedback] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ createdAt: { $gte: start } }),
    User.aggregate<Activity>([
      { $match: { 'reviews.completedAt': { $gte: start } } },
      { $project: { 'reviews.platform': 1, 'reviews.completedAt': 1, 'reviews.score': 1 } },
      { $unwind: '$reviews' },
      { $match: { 'reviews.completedAt': { $gte: start, $lte: now } } },
      { $facet: {
        totals: [
          { $group: { _id: '$_id', count: { $sum: 1 }, scores: { $sum: '$reviews.score' } } },
          { $group: { _id: null, active: { $sum: 1 }, reviews: { $sum: '$count' }, sum: { $sum: '$scores' } } },
          { $project: { active: 1, reviews: 1, average: { $divide: ['$sum', '$reviews'] } } },
        ],
        trend: [
          { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$reviews.completedAt' } }, user: '$_id' }, reviews: { $sum: 1 } } },
          { $group: { _id: '$_id.day', active: { $sum: 1 }, reviews: { $sum: '$reviews' } } },
        ],
        platforms: [{ $group: { _id: '$reviews.platform', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
      } },
    ]),
    Feedback.countDocuments(),
    Feedback.find().select('name category rating message createdAt').sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PER_PAGE).limit(PER_PAGE).lean(),
  ]);
  const totals = activity?.totals[0];
  return {
    registered, signups, days,
    active: totals?.active ?? 0, reviews: totals?.reviews ?? 0,
    average: totals ? Math.round(totals.average) : null,
    trend: Array.from({ length: days }, (_, offset) => {
      const date = new Date(start.getTime() + DAY * offset).toISOString().slice(0, 10);
      const value = activity?.trend.find(row => row._id === date);
      return { date, active: value?.active ?? 0, reviews: value?.reviews ?? 0 };
    }),
    platforms: (activity?.platforms ?? []).map(row => ({ platform: row._id, count: row.count })),
    feedback, feedbackCount, pages: Math.ceil(feedbackCount / PER_PAGE),
  };
}
