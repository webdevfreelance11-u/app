import type { RequestHandler } from 'express';
import { getDailyLimits } from '../services/config.js';
import { countUsageSince } from '../services/usage.js';
import type { AuthContext, DailyLimits } from '../types.js';
import { AppError } from './error.js';

export function limitForAuth(auth: AuthContext | undefined, limits: DailyLimits): number {
  if (!auth || auth.kind === 'guest') return limits.guestDaily;
  const active = auth.entitlement?.active === true && auth.entitlement.plan !== 'none';
  return active ? limits.premiumDaily : limits.freeDaily;
}

/** Rolling 24-hour generation quota counted in usage_events. */
export const enforceUsageLimit: RequestHandler = (req, _res, next) => {
  (async () => {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHORIZED', 'Include a stable X-Device-Id header or sign in to continue.');
    }
    const limits = await getDailyLimits();
    const limit = limitForAuth(req.auth, limits);

    const used = await countUsageSince(req.auth.identityKey);
    const remaining = Math.max(0, limit - used);
    req.limitInfo = { limit, used, remaining };

    if (used >= limit) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'You have reached today\'s limit. Come back tomorrow or sign in for more generations.',
        { remainingToday: 0, limit, used },
      );
    }
  })().catch(next);
};
