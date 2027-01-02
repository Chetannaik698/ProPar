import type { Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { User, type IUser } from '../models/User.js';
import { isOwner } from '../services/owner.service.js';
import { summarizeStyle } from '../services/style.service.js';
import { sessionSeconds, signToken } from '../utils/jwt.js';
import { sessionFromRequest } from '../middleware/auth.middleware.js';
import { sendMagicLinkEmail, isSmtpConfigured, sendVerificationEmail, sendPasswordResetEmail } from '../utils/email.js';
import { hashPassword, verifyPassword } from '../utils/hash.js';
import { env, isProduction } from '../config/env.js';
import { summarizeUsage } from '../services/credits.service.js';

const googleClient = env.GOOGLE_CLIENT_ID ? new OAuth2Client(env.GOOGLE_CLIENT_ID) : null;
const email = z.string().trim().max(254).email().toLowerCase();
const password = z.string().min(8).max(256);
const token = z.string().regex(/^[a-f0-9]{64}$/);
const googleInput = z.object({ idToken: z.string().min(1).max(12000) });
const linkHash = (value: string) => createHash('sha256').update(value).digest('hex');
const linkSecret = () => randomBytes(32).toString('hex');
const expiresIn = (minutes: number) => new Date(Date.now() + minutes * 60_000);
const clearLinks = {
  verificationToken: 1, verificationTokenExpiresAt: 1,
  magicLinkHash: 1, magicLinkExpiresAt: 1,
  resetPasswordToken: 1, resetPasswordExpiresAt: 1,
};
const invalidLink = { error: 'This link is invalid or expired. Request a new one.' };
const invalidCredentials = { error: 'Invalid email or password. If you signed up with Google, continue with Google.' };

function setSessionCookie(res: Response, value: string) {
  res.cookie('token', value, {
    httpOnly: true, secure: isProduction, sameSite: isProduction ? 'none' : 'lax', path: '/',
    maxAge: value ? sessionSeconds * 1000 : 0,
  });
}

function profile(user: IUser, googleVerified: boolean) {
  return {
    id: user._id, email: user.email, name: user.name, avatarUrl: user.avatarUrl,
    provider: user.provider, createdAt: user.createdAt, isEmailVerified: user.isEmailVerified,
    owner: isOwner({ email: user.email, googleVerified }, user),
    style: summarizeStyle(user), usage: summarizeUsage(user.reviews, user.email),
  };
}

async function issueSession(res: Response, user: IUser, googleVerified = false) {
  const jti = randomUUID();
  // A concurrent password reset or identity change must win over a stale login.
  const result = await User.updateOne({
    _id: user._id, authVersion: user.authVersion ?? null, isEmailVerified: true,
    provider: user.provider,
  }, {
    $set: { lastLoginAt: new Date() },
    $push: { sessionIds: { $each: [jti], $slice: -20 } },
  });
  if (!result.matchedCount) return res.status(401).json({ error: 'Please sign in again.' });
  setSessionCookie(res, signToken(String(user._id), user.email, googleVerified, jti));
  return res.json({ user: profile(user, googleVerified) });
}

export async function getMe(req: Request, res: Response) {
  const user = req.user && await User.findById(req.user.userId);
  if (!user) return res.status(401).json({ error: 'Please sign in.' });
  return res.json({ user: profile(user, req.user?.googleVerified === true) });
}

export async function logout(req: Request, res: Response) {
  const session = sessionFromRequest(req);
  if (session) {
    await User.updateOne({ _id: session.userId }, { $pull: { sessionIds: session.jti } });
  }
  setSessionCookie(res, '');
  return res.json({ message: 'Signed out.' });
}

interface GoogleIdentity {
  providerId: string;
  email: string;
  name: string;
  picture?: string | undefined;
  authoritative: boolean;
}

async function signInWithGoogle(identity: GoogleIdentity, res: Response) {
  const { providerId, name, picture, authoritative } = identity;
  const provider = 'google';
  const conflict = () => res.status(409).json({
    error: 'Please use your original sign-in method or reset your email password.',
  });
  let user = await User.findOne({ provider, providerId });
  if (user) {
    if (user.email !== identity.email || user.provider !== provider || user.providerId !== providerId) return conflict();
    if (picture) user.avatarUrl = picture;
    user.isEmailVerified = true;
    await user.save();
    return issueSession(res, user, true);
  }
  // A third-party mailbox linked to a Google account needs separate mailbox verification.
  if (!authoritative) return res.status(403).json({ error: 'Please use email sign-up for this address.' });
  const existing = await User.findOne({ email: identity.email }).select('+verificationToken');
  const fields = { provider, providerId, name, avatarUrl: picture ?? null, isEmailVerified: true };
  if (existing) {
    // Old Google logins could mark a password account verified while leaving
    // its original verification challenge outstanding. Never activate that password.
    if (existing.provider !== 'email' || (existing.isEmailVerified && !existing.verificationToken)) return conflict();
    user = await User.findOneAndUpdate({
      _id: existing._id, provider: 'email', authVersion: existing.authVersion ?? null,
      $or: [{ isEmailVerified: false }, { verificationToken: { $type: 'string' } }],
    }, {
      $set: { ...fields, sessionIds: [], authVersion: randomUUID() },
      $unset: { ...clearLinks, password: 1 },
    }, { new: true });
    if (!user) return conflict();
  } else {
    user = await User.create({ ...fields, email: identity.email });
  }
  return issueSession(res, user, true);
}

export async function googleAuth(req: Request, res: Response) {
  if (!googleClient || !env.GOOGLE_CLIENT_ID) return res.sendStatus(404);
  const input = googleInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Google sign-in required.' });
  const ticket = await googleClient.verifyIdToken({
    idToken: input.data.idToken, audience: env.GOOGLE_CLIENT_ID,
  }).catch(() => undefined);
  const data = ticket?.getPayload();
  const address = email.safeParse(data?.email);
  if (!address.success || !data?.sub || data.email_verified !== true) {
    return res.status(401).json({ error: 'Google sign-in failed.' });
  }
  return signInWithGoogle({
    providerId: data.sub, email: address.data,
    name: data.name || address.data.split('@')[0] || 'User', picture: data.picture,
    authoritative: address.data.endsWith('@gmail.com') || Boolean(data.hd),
  }, res);
}

function mailUnavailable(res: Response) {
  return res.status(503).json({ error: 'Email delivery is unavailable. Please try again later.' });
}

// Keep SMTP latency and delivery failures out of public account lookup responses.
function sendInBackground(delivery: Promise<void>) {
  void delivery.catch(() => console.error('Account email delivery failed'));
}

async function resendVerification(user: IUser) {
  const raw = linkSecret();
  const updated = await User.updateOne({ _id: user._id, provider: 'email', isEmailVerified: false }, {
    $set: { verificationToken: linkHash(raw), verificationTokenExpiresAt: expiresIn(1440) },
  });
  if (updated.matchedCount) sendInBackground(sendVerificationEmail(user.email, raw));
}

export async function signUp(req: Request, res: Response) {
  const input = z.object({ email, name: z.string().trim().min(1).max(100), password }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Enter a valid name, email and password (8–256 characters).' });
  if (!isSmtpConfigured()) return mailUnavailable(res);
  const { email: address, name } = input.data;
  const response = { message: 'Check your inbox if this address can be registered.', email: address };
  const raw = linkSecret();
  const hashed = await hashPassword(input.data.password);
  const existing = await User.findOne({ email: address });
  if (existing) {
    if (existing.provider === 'email' && !existing.isEmailVerified) await resendVerification(existing);
  } else {
    try {
      await User.create({
        email: address, name, password: hashed, provider: 'email', isEmailVerified: false,
        verificationToken: linkHash(raw), verificationTokenExpiresAt: expiresIn(1440),
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return res.status(201).json(response);
      throw error;
    }
    sendInBackground(sendVerificationEmail(address, raw));
  }
  return res.status(201).json(response);
}

// Equalize the password derivation work for missing and non-password accounts.
const dummyHash = hashPassword(linkSecret());

export async function login(req: Request, res: Response) {
  const input = z.object({ email, password: z.string().min(1).max(256) }).safeParse(req.body);
  if (!input.success) return res.status(401).json(invalidCredentials);
  const user = await User.findOne({ email: input.data.email, provider: 'email' }).select('+password +verificationToken');
  const valid = await verifyPassword(input.data.password, user?.password || await dummyHash);
  if (!user?.password || !valid) return res.status(401).json(invalidCredentials);
  if (!user.isEmailVerified) {
    if (!isSmtpConfigured()) return mailUnavailable(res);
    await resendVerification(user);
    return res.status(403).json({ error: 'Unverified email', message: 'Please check your inbox.' });
  }
  if (user.verificationToken) {
    return res.status(403).json({ error: 'Reset your password or continue with Google to secure your account.' });
  }
  return issueSession(res, user);
}

export async function verifyEmail(req: Request, res: Response) {
  const input = z.object({ token, password }).safeParse(req.body);
  if (!input.success) return res.status(400).json(invalidLink);
  const filter = { provider: 'email', isEmailVerified: false, verificationToken: linkHash(input.data.token) };
  const pending = await User.findOne({ ...filter, verificationTokenExpiresAt: { $gt: new Date() } }).select('+password');
  if (!pending?.password || !await verifyPassword(input.data.password, pending.password)) {
    return res.status(400).json({ error: 'Check your link and sign-up password, or request a password reset.' });
  }
  const user = await User.findOneAndUpdate({
    ...filter, _id: pending._id, verificationTokenExpiresAt: { $gt: new Date() },
  }, {
    $set: { isEmailVerified: true, authVersion: randomUUID(), sessionIds: [] }, $unset: clearLinks,
  }, { new: true });
  if (!user) return res.status(400).json(invalidLink);
  return issueSession(res, user);
}

async function requestLink(req: Request, res: Response, reset: boolean) {
  const input = z.object({ email }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (!isSmtpConfigured()) return mailUnavailable(res);
  const address = input.data.email;
  const raw = linkSecret();
  const user = await User.findOneAndUpdate({
    email: address, provider: 'email',
    ...(!reset ? { isEmailVerified: true, verificationToken: null } : {}),
  }, { $set: reset
    ? { resetPasswordToken: linkHash(raw), resetPasswordExpiresAt: expiresIn(60) }
    : { magicLinkHash: linkHash(raw), magicLinkExpiresAt: expiresIn(15) },
  });
  if (user) {
    sendInBackground(reset ? sendPasswordResetEmail(address, raw) : sendMagicLinkEmail(address, raw));
  } else if (!reset) {
    const pending = await User.findOne({ email: address, provider: 'email', isEmailVerified: false });
    if (pending) await resendVerification(pending);
  }
  return res.json({ email: address, message: 'If this email is eligible, we will send a link. Check your inbox.' });
}

export const sendMagicLink = (req: Request, res: Response) => requestLink(req, res, false);
export const forgotPassword = (req: Request, res: Response) => requestLink(req, res, true);

export async function verifyMagicLink(req: Request, res: Response) {
  const input = z.object({ token }).safeParse(req.body);
  if (!input.success) return res.status(400).json(invalidLink);
  const user = await User.findOneAndUpdate({
    provider: 'email', isEmailVerified: true, verificationToken: null,
    magicLinkHash: linkHash(input.data.token), magicLinkExpiresAt: { $gt: new Date() },
  }, { $unset: { magicLinkHash: 1, magicLinkExpiresAt: 1 } }, { new: true });
  if (!user) return res.status(400).json(invalidLink);
  return issueSession(res, user);
}

export async function resetPassword(req: Request, res: Response) {
  const input = z.object({ token, password }).safeParse(req.body);
  if (!input.success) return res.status(400).json(invalidLink);
  const hashed = await hashPassword(input.data.password);
  const updated = await User.updateOne({
    provider: 'email', resetPasswordToken: linkHash(input.data.token),
    resetPasswordExpiresAt: { $gt: new Date() },
  }, {
    $set: { password: hashed, isEmailVerified: true, authVersion: randomUUID(), sessionIds: [] },
    $unset: clearLinks,
  });
  if (!updated.matchedCount) return res.status(400).json(invalidLink);
  setSessionCookie(res, '');
  return res.json({ message: 'Password reset. Please sign in again.' });
}
