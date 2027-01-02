import { createHmac } from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { asyncHandler } from './errorHandler.js';

// Shared across workers. Expired windows never count even if TTL cleanup is delayed.
export const AuthWindow = mongoose.model('AuthWindow', new mongoose.Schema({
  _id: String,
  count: Number,
  expiresAt: { type: Date, required: true, expires: 0 },
}));

const interval = 10 * 60 * 1000;
export function authLimit(group: string, ipLimit: number, emailLimit?: number) {
  return asyncHandler(async (req, res, next) => {
    const end = (Math.floor(Date.now() / interval) + 1) * interval;
    const allowed = async (key: string, limit: number) => {
      const id = createHmac('sha256', env.JWT_SECRET).update(group + ':' + end + ':' + key).digest('hex');
      const counter = await AuthWindow.findOneAndUpdate({ _id: id }, {
        $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(end) },
      }, { upsert: true, new: true });
      return (counter?.count ?? Infinity) <= limit;
    };
    const address: unknown = req.body?.email;
    if (!await allowed('ip:' + req.ip, ipLimit) ||
        (emailLimit && typeof address === 'string' &&
          !await allowed('email:' + address.trim().toLowerCase(), emailLimit))) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((end - Date.now()) / 1000))));
      res.status(429).json({ error: 'Too many requests. Please wait a few minutes and try again.' });
      return;
    }
    next();
  });
}
