/**
 * JWT Utility
 *
 * Sign and verify JSON Web Tokens for user authentication.
 *
 * @module utils/jwt
 */

import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';

/**
 * JWT payload interface
 */
export interface JwtPayload {
  userId: string;
  email: string;
  googleVerified?: boolean;
  jti: string;
}

/**
 * Parse a duration string like "7d", "24h", "30m" into seconds.
 */
const parseDuration = (duration: string): number => {
  const match = duration.match(/^(\d+)([dhms])$/);
  if (!match) return 604800; // Default: 7 days in seconds

  const numStr = match[1];
  const unit = match[2];
  if (!numStr || !unit) return 604800;

  const value = parseInt(numStr, 10);
  switch (unit) {
    case 'd': return value * 86400;
    case 'h': return value * 3600;
    case 'm': return value * 60;
    case 's': return value;
    default: return 604800;
  }
};

/**
 * Sign a JWT for a given user
 *
 * @param userId  - MongoDB user ID
 * @param email   - User email
 * @returns Signed JWT string
 */
export const sessionSeconds = Math.min(parseDuration(env.JWT_EXPIRES_IN), 7 * 86400);
export const signToken = (userId: string, email: string, googleVerified = false, jti: string = randomUUID()): string => {
  return jwt.sign(
    { userId, email, googleVerified, jti },
    env.JWT_SECRET as jwt.Secret,
    { algorithm: 'HS256', expiresIn: sessionSeconds, issuer: 'propaar', audience: 'propaar-session' }
  );
};

/**
 * Verify and decode a JWT
 *
 * @param token - JWT string
 * @returns Decoded payload
 * @throws {JsonWebTokenError} If token is invalid or expired
 */
export const verifyToken = (token: string): JwtPayload => {
  const payload = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'], issuer: 'propaar', audience: 'propaar-session',
  });
  if (typeof payload === 'string' || !payload.jti || !payload.exp ||
      typeof payload['userId'] !== 'string' || typeof payload['email'] !== 'string') {
    throw new Error('Invalid session');
  }
  return payload as JwtPayload;
};
