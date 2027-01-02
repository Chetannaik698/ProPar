/**
 * User Model
 *
 * Stores user accounts for authentication.
 * Google and email sign-in. Retain earlier provider labels for historical records.
 *
 * @module models/User
 */

import mongoose, { Schema, Document } from 'mongoose';
import { LEARNING_REASONS, TRAITS, type LearningSample, type StyleSample } from '../services/style.service.js';
import { ANALYSIS_PLATFORMS, type PlatformId } from '../types/analysis.types.js';

export interface ReviewRecord {
  requestId: string;
  platform: PlatformId;
  creditDay?: string;
  expiresAt?: Date;
  completedAt?: Date;
  score?: number;
  styleTags?: string[];
  feedbackRating?: 'helpful' | 'needs_work';
  feedbackReason?: (typeof LEARNING_REASONS)[number];
}

const reviewSchema = new Schema<ReviewRecord>({
  requestId: { type: String, required: true },
  platform: { type: String, enum: ANALYSIS_PLATFORMS, required: true },
  creditDay: String,
  expiresAt: Date,
  completedAt: Date,
  score: { type: Number, min: 0, max: 100 },
  styleTags: [{ type: String, enum: TRAITS }],
  feedbackRating: { type: String, enum: ['helpful', 'needs_work'] },
  feedbackReason: { type: String, enum: LEARNING_REASONS },
}, { _id: false });

const learningSampleSchema = new Schema<LearningSample>({
  rating: { type: String, enum: ['helpful', 'needs_work'], required: true },
  reason: { type: String, enum: LEARNING_REASONS },
  platform: { type: String, enum: ANALYSIS_PLATFORMS, required: true },
  tags: [{ type: String, enum: TRAITS }],
}, { _id: false });

/**
 * Auth provider types
 */
export type AuthProvider = 'google' | 'apple' | 'microsoft' | 'email';

/**
 * User document interface
 */
export interface IUser extends Document {
  reviews: ReviewRecord[];
  styleVersion?: string | null;
  styleSamples?: StyleSample[];
  learningSamples?: LearningSample[];
  email: string;
  name: string;
  password?: string;
  isEmailVerified: boolean;
  sessionIds: string[];
  authVersion?: string;
  magicLinkHash?: string;
  magicLinkExpiresAt?: Date;
  verificationToken?: string;
  verificationTokenExpiresAt?: Date;
  resetPasswordToken?: string;
  resetPasswordExpiresAt?: Date;
  avatarUrl?: string;
  provider: AuthProvider;
  providerId?: string;
  lastLoginAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    reviews: { type: [reviewSchema], default: [] },
    styleVersion: { type: String, default: null },
    styleSamples: {
      type: [new Schema<StyleSample>({ tags: [{ type: String, enum: TRAITS }] }, { _id: false })],
      default: [],
    },
    learningSamples: { type: [learningSampleSchema], default: [] },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    password: {
      type: String,
      default: null,
      select: false,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    sessionIds: { type: [String], default: [], select: false },
    authVersion: { type: String, default: null },
    magicLinkHash: { type: String, select: false },
    magicLinkExpiresAt: { type: Date, select: false },
    verificationToken: {
      type: String,
      default: null,
      select: false,
    },
    verificationTokenExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    resetPasswordToken: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    provider: {
      type: String,
      required: true,
      enum: ['google', 'apple', 'microsoft', 'email'],
      default: 'email',
    },
    providerId: {
      type: String,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Compound index for provider lookups
 */
userSchema.index({ provider: 1, providerId: 1 });
userSchema.index({ providerId: 1, provider: 1 }, {
  unique: true,
  partialFilterExpression: { providerId: { $type: 'string' } },
});

export const User = mongoose.model<IUser>('User', userSchema);
