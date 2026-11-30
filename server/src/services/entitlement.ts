import { prisma } from '../db.js';
import type { ContractEntitlement, EntitlementSourceValue, Plan, VerifiedPurchase } from '../types.js';

interface EntitlementRow {
  active: boolean;
  plan: string;
  expiresAt: Date | null;
  source: string;
  productId: string | null;
}

const PLANS: Plan[] = ['none', 'lifetime', 'monthly', 'yearly'];
const SOURCES: EntitlementSourceValue[] = ['none', 'google_play', 'app_store', 'manual'];

function planOf(value: string): Plan {
  return PLANS.includes(value as Plan) ? (value as Plan) : 'none';
}

function sourceOf(value: string): EntitlementSourceValue {
  return SOURCES.includes(value as EntitlementSourceValue) ? (value as EntitlementSourceValue) : 'none';
}

export function entitlementIsActive(row: EntitlementRow): boolean {
  return row.active && (!row.expiresAt || row.expiresAt.getTime() > Date.now());
}

export function toContractEntitlement(row: EntitlementRow): ContractEntitlement {
  const active = entitlementIsActive(row);
  return {
    active,
    plan: active ? planOf(row.plan) : 'none',
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    source: active ? sourceOf(row.source) : 'none',
    productId: active ? row.productId : null,
  };
}

export const EMPTY_ENTITLEMENT: ContractEntitlement = {
  active: false,
  plan: 'none',
  expiresAt: null,
  source: 'none',
  productId: null,
};

export async function getOrCreateEntitlement(userId: string) {
  const existing = await prisma.entitlement.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.entitlement.create({
    data: { userId, active: false, plan: 'none', source: 'none' },
  });
}

export async function getContractEntitlement(userId: string): Promise<ContractEntitlement> {
  try {
    const row = await getOrCreateEntitlement(userId);
    return toContractEntitlement(row);
  } catch {
    return EMPTY_ENTITLEMENT;
  }
}

function expiryForPlan(purchase: VerifiedPurchase): Date | null {
  if (purchase.expiresAt) return purchase.expiresAt;
  if (purchase.plan === 'monthly') return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  if (purchase.plan === 'yearly') return new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  return null;
}

export async function grantEntitlement(userId: string, purchase: VerifiedPurchase): Promise<ContractEntitlement> {
  const expiresAt = expiryForPlan(purchase);
  const entitlement = await prisma.entitlement.upsert({
    where: { userId },
    create: {
      userId,
      active: true,
      plan: purchase.plan,
      source: purchase.source,
      productId: purchase.productId,
      expiresAt,
    },
    update: {
      active: true,
      plan: purchase.plan,
      source: purchase.source,
      productId: purchase.productId,
      expiresAt,
    },
  });

  const purchaseData = {
    userId,
    provider: purchase.source,
    productId: purchase.productId,
    purchaseToken: purchase.source === 'google_play' ? purchase.transactionId : null,
    transactionId: purchase.source === 'app_store' ? purchase.transactionId : null,
    originalTransactionId: purchase.originalTransactionId,
    packageName: purchase.packageName,
    plan: purchase.plan,
    expiresAt,
    verifiedAt: new Date(),
  };

  if (purchase.source === 'google_play') {
    await prisma.purchase.upsert({
      where: { provider_purchaseToken: { provider: purchase.source, purchaseToken: purchase.transactionId } },
      create: purchaseData,
      update: purchaseData,
    });
  } else {
    await prisma.purchase.upsert({
      where: { provider_transactionId: { provider: purchase.source, transactionId: purchase.transactionId } },
      create: purchaseData,
      update: purchaseData,
    });
  }

  return toContractEntitlement(entitlement);
}

export async function expireStaleEntitlements(): Promise<number> {
  const result = await prisma.entitlement.updateMany({
    where: { active: true, expiresAt: { lt: new Date() } },
    data: { active: false, plan: 'none', source: 'none', productId: null },
  });
  return result.count;
}
