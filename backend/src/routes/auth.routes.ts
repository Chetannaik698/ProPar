import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { authLimit } from '../middleware/authLimit.js';
import {
  sendMagicLink, verifyMagicLink, googleAuth, getMe,
  signUp, login, verifyEmail, forgotPassword, resetPassword, logout,
} from '../controllers/auth.controller.js';

export const authRoutes = Router();

authRoutes.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

const mail = authLimit('mail', 20, 4);
const password = authLimit('password', 40, 10);
const identity = authLimit('identity', 60);
authRoutes.post('/email/send', mail, asyncHandler(sendMagicLink));
authRoutes.post('/email/verify', password, asyncHandler(verifyMagicLink));
authRoutes.post('/signup', mail, asyncHandler(signUp));
authRoutes.post('/login', password, asyncHandler(login));
authRoutes.post('/verify-email', password, asyncHandler(verifyEmail));
authRoutes.post('/forgot-password', mail, asyncHandler(forgotPassword));
authRoutes.post('/reset-password', password, asyncHandler(resetPassword));
authRoutes.post('/logout', asyncHandler(logout));
authRoutes.post('/google', identity, asyncHandler(googleAuth));
authRoutes.get('/me', requireAuth, asyncHandler(getMe));
