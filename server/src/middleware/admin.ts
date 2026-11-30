import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../env.js';
import type { AdminContext } from '../types.js';
import { AppError } from './error.js';

export const ADMIN_TOKEN_TTL_SECONDS = 12 * 60 * 60;

export function signAdminToken(email: string): string {
  return jwt.sign({ role: 'admin', sub: email.toLowerCase() }, env.JWT_ADMIN_SECRET, {
    algorithm: 'HS256',
    expiresIn: ADMIN_TOKEN_TTL_SECONDS,
  });
}

export const requireAdmin: RequestHandler = (req, _res, next) => {
  const header = req.header('authorization');
  if (!header || !/^Bearer\s+/i.test(header)) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Admin sign-in required.'));
  }
  const token = header.replace(/^Bearer\s+/i, '').trim();
  try {
    const payload = jwt.verify(token, env.JWT_ADMIN_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || payload.role !== 'admin' || typeof payload.sub !== 'string') {
      throw new Error('invalid admin token payload');
    }
    const context: AdminContext = {
      email: payload.sub,
      iat: payload.iat,
      exp: payload.exp,
    };
    req.admin = context;
    next();
  } catch {
    next(new AppError(401, 'UNAUTHORIZED', 'Your admin session is invalid or has expired.'));
  }
};
