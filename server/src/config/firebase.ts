import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { env, isFirebaseConfigured } from '../env.js';
import { logger } from '../logger.js';

let initialized = false;

if (isFirebaseConfigured()) {
  try {
    if (getApps().length === 0) {
      initializeApp({
        credential: cert({
          projectId: env.FIREBASE_PROJECT_ID,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey: env.FIREBASE_PRIVATE_KEY,
        }),
        storageBucket: env.FIREBASE_STORAGE_BUCKET || undefined,
      });
    } else {
      getApp();
    }
    initialized = true;
  } catch (error) {
    logger.error({ err: error }, 'Firebase Admin initialization failed; sign-in will be unavailable');
  }
} else {
  logger.warn('Firebase credentials are not configured; guest mode only');
}

export function getFirebaseAuth(): Auth | null {
  return initialized ? getAuth() : null;
}
