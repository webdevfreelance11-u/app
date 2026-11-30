import { readFileSync } from 'node:fs';
import { google } from 'googleapis';
import { env, isGooglePlayConfigured } from '../env.js';
import { logger } from '../logger.js';
import { AppError } from '../middleware/error.js';
import type { BillingInput, BillingProductId, VerifiedPurchase } from '../types.js';

const PLAN_BY_PRODUCT: Record<BillingProductId, 'lifetime' | 'monthly' | 'yearly'> = {
  remove_ads_lifetime: 'lifetime',
  remove_ads_monthly: 'monthly',
  remove_ads_yearly: 'yearly',
};

function serviceAccountCredentials(): Record<string, string> {
  const raw = env.PLAY_SERVICE_ACCOUNT_JSON.trim();
  const json = raw.startsWith('{') ? raw : readFileSync(raw, 'utf8');
  return JSON.parse(json) as Record<string, string>;
}

/** Verifies a Google Play purchase with the androidpublisher API. Never grants on error. */
export async function verifyGooglePurchase(input: BillingInput): Promise<VerifiedPurchase> {
  if (!isGooglePlayConfigured()) {
    throw new AppError(402, 'PAYMENT_REQUIRED', 'Google Play billing is not configured on this server yet.');
  }
  if (!input.purchaseToken) {
    throw new AppError(400, 'VALIDATION_ERROR', 'A Google Play purchase token is required.');
  }
  const packageName = input.packageName || env.ANDROID_PACKAGE_NAME;
  if (!packageName) {
    throw new AppError(400, 'VALIDATION_ERROR', 'An Android package name is required.');
  }

  let auth: google.auth.GoogleAuth;
  try {
    auth = new google.auth.GoogleAuth({
      credentials: serviceAccountCredentials(),
      scopes: ['https://www.googleapis.com/auth/androidpublisher'],
    });
  } catch (error) {
    logger.error({ err: error }, 'Invalid Google Play service account');
    throw new AppError(402, 'PAYMENT_REQUIRED', 'Google Play billing is misconfigured on this server.');
  }

  const publisher = google.androidpublisher({ version: 'v3', auth });
  const token = input.purchaseToken;

  try {
    if (input.productId === 'remove_ads_lifetime') {
      const response = await publisher.purchases.products.get({
        packageName,
        productId: input.productId,
        purchaseToken: token,
      });
      const purchase = response.data;
      if (purchase.purchaseState !== 0) {
        throw new Error(`unexpected purchase state ${purchase.purchaseState}`);
      }
      return {
        plan: 'lifetime',
        productId: input.productId,
        expiresAt: null,
        source: 'google_play',
        transactionId: purchase.orderId || token,
        originalTransactionId: null,
        packageName,
      };
    }

    const response = await publisher.purchases.subscriptionsv2.get({ packageName, token });
    const subscription = response.data;
    if (
      subscription.subscriptionState !== 'SUBSCRIPTION_STATE_ACTIVE' &&
      subscription.subscriptionState !== 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'
    ) {
      throw new Error(`subscription is not active: ${subscription.subscriptionState}`);
    }
    const lineItem = subscription.lineItems?.[0];
    if (lineItem?.productId && lineItem.productId !== input.productId) {
      throw new Error('product id does not match the verified subscription');
    }
    const expiresAt = lineItem?.expiryTime ? new Date(lineItem.expiryTime) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) throw new Error('invalid expiry time');

    return {
      plan: PLAN_BY_PRODUCT[input.productId],
      productId: input.productId,
      expiresAt,
      source: 'google_play',
      transactionId: token,
      originalTransactionId: null,
      packageName,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    logger.warn({ err: error, productId: input.productId }, 'Google Play verification failed');
    throw new AppError(
      402,
      'PAYMENT_REQUIRED',
      'We could not verify this Google Play purchase. Please try Restore Purchase or contact support.',
    );
  }
}
