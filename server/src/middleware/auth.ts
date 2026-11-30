import type { RequestHandler } from 'express';
import { getFirebaseAuth } from '../config/firebase.js';
import { prisma } from '../db.js';
import { env } from '../env.js';
import { logger } from '../logger.js';
import { getContractEntitlement } from '../services/entitlement.js';
import type { AuthContext } from '../types.js';
import { sha256, toContractProvider, toProviderEnum } from '../utils.js';
import { AppError } from './error.js';

export function isAdminEmail(email: string | undefined | null): boolean {
  return Boolean(email) && email!.toLowerCase() === env.ADMIN_EMAIL.toLowerCase();
}

/** Verifies an optional Firebase ID token. Guests are identified by a hashed X-Device-Id. */
export const optionalAuth: RequestHandler = (req, _res, next) => {
  (async () => {
    const header = req.header('authorization');
    if (header && /^Bearer\s+/i.test(header)) {
      const token = header.replace(/^Bearer\s+/i, '').trim();
      if (!token) throw new AppError(401, 'UNAUTHORIZED', 'Your session is invalid. Please sign in again.');
      const firebaseAuth = getFirebaseAuth();
      if (!firebaseAuth) {
        throw new AppError(401, 'UNAUTHORIZED', 'Sign-in is not configured on this server yet. Please try again later.');
      }

      let decoded;
      try {
        decoded = await firebaseAuth.verifyIdToken(token);
      } catch (error) {
        logger.debug({ err: error }, 'Firebase token verification failed');
        throw new AppError(401, 'UNAUTHORIZED', 'Your session has expired. Please sign in again.');
      }

      const provider = toProviderEnum(decoded.firebase?.sign_in_provider);
      const existing = await prisma.user.findUnique({ where: { firebaseUid: decoded.uid } });
      const user = await prisma.user.upsert({
        where: { firebaseUid: decoded.uid },
        create: {
          firebaseUid: decoded.uid,
          email: decoded.email ?? null,
          displayName: decoded.name ?? '',
          photoURL: decoded.picture ?? '',
          provider,
        },
        update: {
          email: decoded.email ?? existing?.email ?? null,
          displayName: decoded.name ?? existing?.displayName ?? '',
          photoURL: decoded.picture ?? existing?.photoURL ?? '',
          provider,
        },
      });

      const entitlement = await getContractEntitlement(user.id);
      const context: AuthContext = {
        kind: 'user',
        uid: decoded.uid,
        userId: user.id,
        email: user.email ?? '',
        displayName: user.displayName,
        photoURL: user.photoURL,
        provider: toContractProvider(user.provider),
        identityKey: decoded.uid,
        entitlement,
        isAdmin: isAdminEmail(user.email),
      };
      req.auth = context;
      return;
    }

    const deviceId = req.header('x-device-id');
    if (deviceId && deviceId.trim()) {
      req.auth = { kind: 'guest', identityKey: sha256(deviceId.trim()), isAdmin: false };
      return;
    }
    req.auth = undefined;
  })().catch(next);
};

export const requireUser: RequestHandler = (req, _res, next) => {
  if (req.auth?.kind !== 'user' || !req.auth.userId) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue.'));
  }
  next();
};

/** Purchases may never be attached to a guest identity. */
export const requirePurchaser: RequestHandler = (req, _res, next) => {
  if (req.auth?.kind !== 'user' || !req.auth.userId) {
    return next(
      new AppError(
        401,
        'PAYMENT_REQUIRED',
        'Sign in or create an account before purchasing so your purchase is not lost.',
      ),
    );
  }
  next();
};
