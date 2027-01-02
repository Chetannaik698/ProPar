import type { Request, Response, NextFunction } from 'express';
import { verifyToken, type JwtPayload } from '../utils/jwt.js';
import { User } from '../models/User.js';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export function sessionFromRequest(req: Request): JwtPayload | undefined {
  const cookie = req.headers.cookie?.match(/(?:^|;)\s*token=([^;]+)/)?.[1];
  const bearer = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
  try {
    const token = cookie ?? bearer;
    return token ? verifyToken(token) : undefined;
  } catch {
    return undefined;
  }
}

function authenticate(required: boolean) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const session = sessionFromRequest(req);
      if (session) {
        const user = await User.findById(session.userId).select('email isEmailVerified +sessionIds');
        if (user?.isEmailVerified && user.email === session.email && user.sessionIds?.includes(session.jti)) {
          req.user = session;
        }
      }
      if (required && !req.user) {
        res.status(401).json({ error: 'Authentication required', message: 'Please sign in to ProPaar again.' });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const requireAuth = authenticate(true);
export const optionalAuth = authenticate(false);
