import { Schema, model } from 'mongoose';

export const CATEGORIES = ['Idea', 'Issue', 'Experience'] as const;

const schema = new Schema({
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  category: { type: String, enum: CATEGORIES, required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  message: { type: String, trim: true, maxlength: 1200, required: true },
}, { timestamps: true });
schema.index({ createdAt: -1, _id: -1 });

export const Feedback = model('Feedback', schema);
