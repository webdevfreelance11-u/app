import { prisma } from '../db.js';
import { readSharedJson, asRecord, asStringArray } from '../utils.js';
import {
  CONTENT_TYPES,
  LANGUAGES,
  LENGTHS,
  NICHES,
  TAG_STYLES,
  TONES,
  type AdsConfigPayload,
  type AnnouncementPayload,
  type DailyLimits,
  type PlatformLimits,
  type PlatformRule,
  type PromptTemplatePayload,
  type PublicAnnouncement,
  type PublicConfig,
  type TagStyle,
} from '../types.js';

export const DEFAULT_DAILY_LIMITS: DailyLimits = { guestDaily: 8, freeDaily: 25, premiumDaily: 500 };

export const DEFAULT_MIN_APP_VERSION = { android: 1, ios: 1 };

const DEFAULT_PLATFORM_LIMITS: PlatformLimits = {
  title: 120,
  description: 2000,
  tagsCount: 10,
  tagsChars: 500,
  hashtagsMin: 2,
  hashtagsMax: 10,
};

export const DEFAULT_ADS_CONFIG: AdsConfigPayload = {
  enabled: true,
  provider: 'admob',
  bannerAndroid: 'ca-app-pub-3940256099942544/6300978111',
  bannerIos: 'ca-app-pub-3940256099942544/2934735716',
  interstitialAndroid: 'ca-app-pub-3940256099942544/1033173712',
  interstitialIos: 'ca-app-pub-3940256099942544/4411468910',
  interstitialEveryNGenerations: 3,
  dailyLimits: { ...DEFAULT_DAILY_LIMITS },
  customBannedTags: [],
  minAppVersion: { ...DEFAULT_MIN_APP_VERSION },
};

interface CacheEntry<T> {
  value: T;
  at: number;
}

const CACHE_TTL_MS = 15_000;
const cache: {
  platforms: CacheEntry<PlatformRule[]> | null;
  ads: CacheEntry<AdsConfigPayload> | null;
  announcement: CacheEntry<PublicAnnouncement | null> | null;
} = {
  platforms: null,
  ads: null,
  announcement: null,
};

export function clearConfigCache(): void {
  cache.platforms = null;
  cache.ads = null;
  cache.announcement = null;
}

function fromCache<T>(entry: CacheEntry<T> | null): T | null {
  if (entry && Date.now() - entry.at < CACHE_TTL_MS) return entry.value;
  return null;
}

function normalizeLimits(value: unknown): PlatformLimits {
  const raw = asRecord(value);
  const number = (key: keyof PlatformLimits, fallback: number): number => {
    const parsed = Number(raw[key]);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const limits: PlatformLimits = {
    title: number('title', DEFAULT_PLATFORM_LIMITS.title),
    description: number('description', DEFAULT_PLATFORM_LIMITS.description),
    tagsCount: number('tagsCount', DEFAULT_PLATFORM_LIMITS.tagsCount),
    tagsChars: number('tagsChars', DEFAULT_PLATFORM_LIMITS.tagsChars),
    hashtagsMin: number('hashtagsMin', DEFAULT_PLATFORM_LIMITS.hashtagsMin),
    hashtagsMax: number('hashtagsMax', DEFAULT_PLATFORM_LIMITS.hashtagsMax),
  };
  if (limits.hashtagsMax < limits.hashtagsMin) limits.hashtagsMax = limits.hashtagsMin;
  return limits;
}

function toTagStyle(value: unknown): TagStyle {
  return TAG_STYLES.includes(value as TagStyle) ? (value as TagStyle) : 'hash';
}

function rowToPlatformRule(row: {
  platformId: string;
  name: string;
  icon: string;
  tagStyle: string;
  defaultTagCount: number;
  limits: unknown;
  promptGuidance: string;
  bestPractices: unknown;
  bannedExamples: unknown;
}): PlatformRule {
  return {
    id: row.platformId,
    name: row.name,
    icon: row.icon,
    tagStyle: toTagStyle(row.tagStyle),
    defaultTagCount: row.defaultTagCount,
    limits: normalizeLimits(row.limits),
    promptGuidance: row.promptGuidance,
    bestPractices: asStringArray(row.bestPractices),
    bannedExamples: asStringArray(row.bannedExamples),
  };
}

interface SharedRulesFile {
  platforms: Array<{
    id: string;
    name: string;
    icon: string;
    tagStyle: string;
    defaultTagCount: number;
    limits: unknown;
    promptGuidance: string;
    bestPractices: string[];
    bannedExamples: string[];
  }>;
}

function fallbackPlatformRules(): PlatformRule[] {
  const file = readSharedJson<SharedRulesFile>('platform-rules.json');
  if (!file || !Array.isArray(file.platforms)) return [];
  return file.platforms.map((item) =>
    toPlatformRule({
      platformId: item.id,
      name: item.name,
      icon: item.icon,
      tagStyle: item.tagStyle,
      defaultTagCount: item.defaultTagCount,
      limits: item.limits,
      promptGuidance: item.promptGuidance,
      bestPractices: item.bestPractices,
      bannedExamples: item.bannedExamples,
    }),
  );
}

export async function getPlatformRules(): Promise<PlatformRule[]> {
  const cached = fromCache(cache.platforms);
  if (cached) return cached;
  try {
    const rows = await prisma.platformTemplate.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });
    const rules = rows.length > 0 ? rows.map(toPlatformRule) : fallbackPlatformRules();
    cache.platforms = { value: rules, at: Date.now() };
    return rules;
  } catch {
    const rules = fallbackPlatformRules();
    cache.platforms = { value: rules, at: Date.now() };
    return rules;
  }
}

export async function getPlatformRule(idOrPlatformId: string): Promise<PlatformRule | null> {
  const rules = await getPlatformRules();
  return rules.find((rule) => rule.id === idOrPlatformId) ?? null;
}

function normalizeDailyLimits(value: unknown): DailyLimits {
  const raw = asRecord(value);
  const read = (key: keyof DailyLimits): number => {
    const parsed = Number(raw[key]);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : DEFAULT_DAILY_LIMITS[key];
  };
  return { guestDaily: read('guestDaily'), freeDaily: read('freeDaily'), premiumDaily: read('premiumDaily') };
}

function normalizeMinVersion(value: unknown): { android: number; ios: number } {
  const raw = asRecord(value);
  const read = (key: 'android' | 'ios'): number => {
    const parsed = Number(raw[key]);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : DEFAULT_MIN_APP_VERSION[key];
  };
  return { android: read('android'), ios: read('ios') };
}

export async function getAdsConfig(): Promise<AdsConfigPayload> {
  const cached = fromCache(cache.ads);
  if (cached) return cached;
  let value: AdsConfigPayload = { ...DEFAULT_ADS_CONFIG, dailyLimits: { ...DEFAULT_DAILY_LIMITS }, customBannedTags: [], minAppVersion: { ...DEFAULT_MIN_APP_VERSION } };
  try {
    const row = await prisma.adsConfig.findFirst({ orderBy: { createdAt: 'asc' } });
    if (row) {
      value = {
        enabled: row.enabled,
        provider: row.provider,
        bannerAndroid: row.bannerAndroid,
        bannerIos: row.bannerIos,
        interstitialAndroid: row.interstitialAndroid,
        interstitialIos: row.interstitialIos,
        interstitialEveryNGenerations: row.interstitialEveryNGenerations,
        dailyLimits: normalizeDailyLimits(row.dailyLimits),
        customBannedTags: asStringArray(row.customBannedTags),
        minAppVersion: normalizeMinVersion(row.minAppVersion),
      };
    }
  } catch {
    // Fall back to the safe defaults when the database is not reachable yet.
  }
  cache.ads = { value, at: Date.now() };
  return value;
}

export async function getDailyLimits(): Promise<DailyLimits> {
  return (await getAdsConfig()).dailyLimits;
}

export async function getCustomBannedTags(): Promise<string[]> {
  return (await getAdsConfig()).customBannedTags;
}

export async function getPublicConfig(): Promise<PublicConfig> {
  const [rules, ads, announcement] = await Promise.all([
    getPlatformRules(),
    getAdsConfig(),
    getActiveAnnouncement(),
  ]);
  return {
    platforms: rules.map((rule) => ({
      id: rule.id,
      name: rule.name,
      icon: rule.icon,
      tagStyle: rule.tagStyle,
      limits: rule.limits,
    })),
    contentTypes: CONTENT_TYPES,
    niches: NICHES,
    languages: LANGUAGES,
    tones: TONES,
    lengths: LENGTHS,
    limits: ads.dailyLimits,
    ads: {
      enabled: ads.enabled,
      provider: ads.provider,
      bannerAndroid: ads.bannerAndroid,
      bannerIos: ads.bannerIos,
      interstitialAndroid: ads.interstitialAndroid,
      interstitialIos: ads.interstitialIos,
      interstitialEveryNGenerations: ads.interstitialEveryNGenerations,
    },
    announcement,
    minAppVersion: ads.minAppVersion,
  };
}

export async function getActiveAnnouncement(): Promise<PublicAnnouncement | null> {
  const cached = fromCache(cache.announcement);
  if (cached !== null) return cached;
  let value: PublicAnnouncement | null = null;
  try {
    const row = await prisma.announcement.findFirst({
      where: { active: true },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });
    if (row) {
      value = { id: row.id, title: row.title, body: row.body, url: row.url, priority: row.priority };
    }
  } catch {
    value = null;
  }
  cache.announcement = { value, at: Date.now() };
  return value;
}

export async function getPublicAnnouncements(): Promise<AnnouncementPayload[]> {
  try {
    const rows = await prisma.announcement.findMany({
      where: { active: true },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    });
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      url: row.url,
      priority: row.priority,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function getPromptTemplate(platformId: string): Promise<PromptTemplatePayload | null> {
  try {
    const row = await prisma.promptTemplate.findFirst({
      where: { platformId, active: true },
      orderBy: { updatedAt: 'desc' },
    });
    if (!row) return null;
    return {
      id: row.id,
      platformId: row.platformId,
      systemPrompt: row.systemPrompt,
      userTemplate: row.userTemplate,
      model: row.model,
      temperature: row.temperature,
      maxTokens: row.maxTokens,
      active: row.active,
    };
  } catch {
    return null;
  }
}
