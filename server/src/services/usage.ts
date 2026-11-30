import { prisma } from '../db.js';
import { dayStart, dayKey } from '../utils.js';

export const ROLLING_WINDOW_MS = 24 * 60 * 60 * 1000;

export function windowStart(now: Date = new Date()): Date {
  return new Date(now.getTime() - ROLLING_WINDOW_MS);
}

export async function countUsageSince(identityKey: string, since: Date = windowStart()): Promise<number> {
  return prisma.usageEvent.count({
    where: { identityKey, createdAt: { gte: since } },
  });
}

export async function remainingForIdentity(identityKey: string, limit: number): Promise<number> {
  const used = await countUsageSince(identityKey);
  return Math.max(0, limit - used);
}

export interface RecordUsageInput {
  identityKey: string;
  userId?: string | null;
  generationId?: string | null;
  platform: string;
  source?: string;
}

export async function recordUsageEvent(input: RecordUsageInput): Promise<void> {
  await prisma.usageEvent.create({
    data: {
      identityKey: input.identityKey,
      kind: 'generate',
      day: dayStart(new Date()),
      createdAt: new Date(),
      userId: input.userId ?? null,
      generationId: input.generationId ?? null,
      metadata: { platform: input.platform, source: input.source ?? 'unknown' },
    },
  });
}

export interface DailyUsageCount {
  day: string;
  count: number;
}

export async function dailyGenerationCounts(days: number): Promise<DailyUsageCount[]> {
  const since = dayStart(new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000));
  const rows = await prisma.usageEvent.groupBy({
    by: ['day'],
    where: { kind: 'generate', createdAt: { gte: since } },
    _count: { _all: true },
    orderBy: { day: 'asc' },
  });
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(dayKey(new Date(row.day)), row._count._all);

  const result: DailyUsageCount[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const key = dayKey(new Date(Date.now() - offset * 24 * 60 * 60 * 1000));
    result.push({ day: key, count: counts.get(key) ?? 0 });
  }
  return result;
}
