import { Router } from 'express';
import { getFirebaseAuth } from '../config/firebase.js';
import { prisma } from '../db.js';
import { logger } from '../logger.js';
import { optionalAuth, requireUser } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/error.js';
import { limitForAuth } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { getDailyLimits } from '../services/config.js';
import { EMPTY_ENTITLEMENT, getContractEntitlement } from '../services/entitlement.js';
import { remainingForIdentity } from '../services/usage.js';
import { sessionSchema, type AuthContext, type SessionResponse } from '../types.js';

export const authRouter = Router();

async function sessionForRequest(req: { auth?: AuthContext }): Promise<SessionResponse> {
  const limits = await getDailyLimits();
  const auth = req.auth;

  if (auth?.kind === 'user' && auth.userId) {
    const entitlement = (await getContractEntitlement(auth.userId)) ?? EMPTY_ENTITLEMENT;
    const dailyLimit = limitForAuth({ ...auth, entitlement }, limits);
    const remainingToday = await remainingForIdentity(auth.identityKey, dailyLimit);
    return {
      user: {
        id: auth.userId,
        email: auth.email ?? '',
        displayName: auth.displayName ?? '',
        photoURL: auth.photoURL ?? '',
        provider: auth.provider ?? 'password',
      },
      entitlement,
      remainingToday,
      dailyLimit,
      isAdmin: auth.isAdmin,
    };
  }

  const dailyLimit = limits.guestDaily;
  const remainingToday = auth ? await remainingForIdentity(auth.identityKey, dailyLimit) : 0;
  return {
    user: null,
    entitlement: EMPTY_ENTITLEMENT,
    remainingToday,
    dailyLimit,
    isAdmin: false,
  };
}

authRouter.post(
  '/auth/session',
  optionalAuth,
  requireUser,
  validateBody(sessionSchema),
  asyncRoute(async (req, res) => {
    const hints = req.validatedBody as { displayName?: string; photoURL?: string };
    const userId = req.auth!.userId!;
    if (hints.displayName !== undefined || hints.photoURL !== undefined) {
      const updated = await prisma.user.update({
        where: { id: userId },
        data: {
          displayName: hints.displayName ?? undefined,
          photoURL: hints.photoURL ?? undefined,
        },
      });
      req.auth!.displayName = updated.displayName;
      req.auth!.photoURL = updated.photoURL;
    }
    res.json(await sessionForRequest(req));
  }),
);

authRouter.get(
  '/me',
  optionalAuth,
  asyncRoute(async (req, res) => {
    res.json(await sessionForRequest(req));
  }),
);

authRouter.delete(
  '/me',
  optionalAuth,
  requireUser,
  asyncRoute(async (req, res) => {
    const userId = req.auth!.userId!;
    await prisma.user.delete({ where: { id: userId } });

    const firebaseAuth = getFirebaseAuth();
    if (firebaseAuth && req.auth!.uid) {
      try {
        await firebaseAuth.deleteUser(req.auth!.uid);
      } catch (error) {
        logger.warn({ err: error }, 'Firebase user deletion failed after local account deletion');
      }
    }
    res.status(204).end();
  }),
);
