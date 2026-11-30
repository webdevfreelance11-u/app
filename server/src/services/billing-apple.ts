import jwt from 'jsonwebtoken';
import { env, isAppStoreConfigured } from '../env.js';
import { logger } from '../logger.js';
import { AppError } from '../middleware/error.js';
import { BILLING_PRODUCT_IDS, type BillingInput, type BillingProductId, type VerifiedPurchase } from '../types.js';

const PLAN_BY_PRODUCT: Record<BillingProductId, 'lifetime' | 'monthly' | 'yearly'> = {
  remove_ads_lifetime: 'lifetime',
  remove_ads_monthly: 'monthly',
  remove_ads_yearly: 'yearly',
};

interface StoreKitTransaction {
  transactionId?: string;
  originalTransactionId?: string;
  productId?: string;
  expiresDate?: number | null;
  cancellationDate?: number | null;
  transactionReason?: string;
}

function providerToken(): string {
  const now = Math.floor(Date.now() / 1000);
  return jwt.sign(
    {
      iss: env.APPLE_ISSUER_ID,
      iat: now,
      exp: now + 20 * 60,
      aud: 'appstoreconnect-v1',
      bid: env.APPLE_BUNDLE_ID,
    },
    env.APPLE_PRIVATE_KEY,
    { algorithm: 'ES256', header: { alg: 'ES256', kid: env.APPLE_KEY_ID } },
  );
}

async function getTransactionFromServerApi(transactionId: string): Promise<StoreKitTransaction | null> {
  const token = providerToken();
  const bases = ['https://api.storekit.itunes.apple.com', 'https://api.sandbox.storekit.itunes.apple.com'];
  for (const base of bases) {
    const response = await fetch(`${base}/inApps/v2/transactions/${encodeURIComponent(transactionId)}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
    if (response.ok) return (await response.json()) as StoreKitTransaction;
    if (response.status === 401 || response.status === 403) {
      throw new Error('App Store Server API rejected the signing key');
    }
  }
  return null;
}

interface LegacyReceiptResponse {
  status?: number;
  latest_receipt_info?: Array<{
    transaction_id?: string;
    original_transaction_id?: string;
    product_id?: string;
    purchase_date_ms?: string;
    expires_date_ms?: string;
    cancellation_date_ms?: string;
  }>;
}

async function getTransactionFromLegacyReceipt(receipt: string): Promise<StoreKitTransaction | null> {
  const urls = ['https://buy.itunes.apple.com/verifyReceipt', 'https://sandbox.itunes.apple.com/verifyReceipt'];
  for (const url of urls) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 'receipt-data': receipt }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) continue;
    const json = (await response.json()) as LegacyReceiptResponse;
    if (json.status === 21007) continue;
    if (json.status !== 0 || !Array.isArray(json.latest_receipt_info)) return null;
    const latest = [...json.latest_receipt_info].sort(
      (a, b) => Number(b.purchase_date_ms ?? b.expires_date_ms ?? 0) - Number(a.purchase_date_ms ?? a.expires_date_ms ?? 0),
    )[0];
    if (!latest) return null;
    return {
      transactionId: latest.transaction_id,
      originalTransactionId: latest.original_transaction_id,
      productId: latest.product_id,
      expiresDate: latest.expires_date_ms ? Number(latest.expires_date_ms) : null,
      cancellationDate: latest.cancellation_date_ms ? Number(latest.cancellation_date_ms) : null,
    };
  }
  return null;
}

function toVerifiedPurchase(transaction: StoreKitTransaction, expectedProductId: BillingProductId): VerifiedPurchase {
  if (!transaction.productId || !BILLING_PRODUCT_IDS.includes(transaction.productId as BillingProductId)) {
    throw new Error('unexpected product id in App Store transaction');
  }
  if (transaction.cancellationDate) throw new Error('transaction was cancelled or refunded');
  const productId = transaction.productId as BillingProductId;
  if (productId !== expectedProductId) throw new Error('product id does not match the requested purchase');
  const transactionId = transaction.transactionId || transaction.originalTransactionId;
  if (!transactionId) throw new Error('transaction has no identifier');

  return {
    plan: PLAN_BY_PRODUCT[productId],
    productId,
    expiresAt: transaction.expiresDate ? new Date(transaction.expiresDate) : null,
    source: 'app_store',
    transactionId,
    originalTransactionId: transaction.originalTransactionId ?? null,
    packageName: env.APPLE_BUNDLE_ID || null,
  };
}

/** Verifies an App Store purchase via StoreKit Server API v2, with legacy receipt fallback. */
export async function verifyApplePurchase(input: BillingInput): Promise<VerifiedPurchase> {
  if (!isAppStoreConfigured()) {
    throw new AppError(402, 'PAYMENT_REQUIRED', 'App Store billing is not configured on this server yet.');
  }
  if (!input.transactionId && !input.receipt) {
    throw new AppError(400, 'VALIDATION_ERROR', 'An App Store transaction id or receipt is required.');
  }

  try {
    const transaction = input.transactionId
      ? await getTransactionFromServerApi(input.transactionId)
      : await getTransactionFromLegacyReceipt(input.receipt);
    if (!transaction) throw new Error('transaction was not found in production or sandbox');
    const verified = toVerifiedPurchase(transaction, input.productId);
    if (verified.expiresAt && Number.isNaN(verified.expiresAt.getTime())) {
      throw new Error('invalid expiry date from App Store');
    }
    return verified;
  } catch (error) {
    if (error instanceof AppError) throw error;
    logger.warn({ err: error, productId: input.productId }, 'App Store verification failed');
    throw new AppError(
      402,
      'PAYMENT_REQUIRED',
      'We could not verify this App Store purchase. Please try Restore Purchase or contact support.',
    );
  }
}
