import { z } from 'zod';

/* -------------------------------------------------------------------------- */
/* Shared constants (mirrors docs/CONTRACT.md)                                */
/* -------------------------------------------------------------------------- */

export const CONTENT_TYPES = [
  'video',
  'reel',
  'short',
  'image post',
  'text post',
  'article',
  'story',
] as const;

export const NICHES = [
  'Education',
  'Tech',
  'Travel',
  'Food',
  'Fitness',
  'Business',
  'Entertainment',
  'Fashion',
  'Gaming',
  'Health',
  'Other',
] as const;

export const LANGUAGES = [
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Hindi',
  'Arabic',
  'Urdu',
  'Japanese',
  'Korean',
  'Other',
] as const;

export const TONES = ['professional', 'casual', 'funny', 'inspiring', 'persuasive'] as const;
export const LENGTHS = ['short', 'medium', 'long'] as const;
export const TAG_STYLES = ['comma', 'hash', 'inline'] as const;
export const BILLING_PRODUCT_IDS = ['remove_ads_lifetime', 'remove_ads_monthly', 'remove_ads_yearly'] as const;

/* -------------------------------------------------------------------------- */
/* Domain types                                                               */
/* -------------------------------------------------------------------------- */

export type TagStyle = (typeof TAG_STYLES)[number];
export type GenerationSource = 'llm' | 'fallback';
export type Plan = 'none' | 'lifetime' | 'monthly' | 'yearly';
export type EntitlementSourceValue = 'none' | 'google_play' | 'app_store' | 'manual';
export type BillingPlatform = 'android' | 'ios';
export type BillingProductId = (typeof BILLING_PRODUCT_IDS)[number];

export interface PlatformLimits {
  title: number;
  description: number;
  tagsCount: number;
  tagsChars: number;
  hashtagsMin: number;
  hashtagsMax: number;
}

export interface PlatformRule {
  id: string;
  name: string;
  icon: string;
  tagStyle: TagStyle;
  defaultTagCount: number;
  limits: PlatformLimits;
  promptGuidance: string;
  bestPractices: string[];
  bannedExamples: string[];
}

export interface PublicPlatform {
  id: string;
  name: string;
  icon: string;
  tagStyle: TagStyle;
  limits: PlatformLimits;
}

export interface KeywordGroups {
  primary: string[];
  secondary: string[];
  longTail: string[];
}

export interface GenerationOutput {
  titles: string[];
  tags: string[];
  hashtags: string[];
  keywords: KeywordGroups;
  description: string;
  hook: string;
  cta: string;
}

export interface GenerationMeta {
  tagStyle: TagStyle;
  tagString: string;
  charCount: {
    title: number;
    description: number;
    tags: number;
  };
  limits: {
    title: number;
    description: number;
    tagsChars: number;
  };
  source: GenerationSource;
  truncated: string[];
}

export interface GenerationResult {
  id: string;
  createdAt: string;
  platform: string;
  input: GenerateInput;
  output: GenerationOutput;
  meta: GenerationMeta;
  remainingToday: number;
}

export interface DailyLimits {
  guestDaily: number;
  freeDaily: number;
  premiumDaily: number;
}

export interface AdsConfigPayload {
  enabled: boolean;
  provider: string;
  bannerAndroid: string;
  bannerIos: string;
  interstitialAndroid: string;
  interstitialIos: string;
  interstitialEveryNGenerations: number;
  dailyLimits: DailyLimits;
  customBannedTags: string[];
  minAppVersion: { android: number; ios: number };
}

export interface AnnouncementPayload {
  id: string;
  title: string;
  body: string;
  url: string;
  priority: number;
  createdAt: string;
}

export interface PublicAnnouncement {
  id: string;
  title: string;
  body: string;
  url: string;
  priority: number;
}

export interface PromptTemplatePayload {
  id: string;
  platformId: string;
  systemPrompt: string;
  userTemplate: string;
  model: string | null;
  temperature: number;
  maxTokens: number;
  active: boolean;
}

export interface PublicConfig {
  platforms: PublicPlatform[];
  contentTypes: readonly string[];
  niches: readonly string[];
  languages: readonly string[];
  tones: readonly string[];
  lengths: readonly string[];
  limits: DailyLimits;
  ads: Omit<AdsConfigPayload, 'dailyLimits' | 'customBannedTags' | 'minAppVersion'>;
  announcement: PublicAnnouncement | null;
  minAppVersion: { android: number; ios: number };
}

export interface ContractUser {
  id: string;
  email: string;
  displayName: string;
  photoURL: string;
  provider: string;
}

export interface ContractEntitlement {
  active: boolean;
  plan: Plan;
  expiresAt: string | null;
  source: EntitlementSourceValue;
  productId: string | null;
}

export interface SessionResponse {
  user: ContractUser | null;
  entitlement: ContractEntitlement;
  remainingToday: number;
  dailyLimit: number;
  isAdmin: boolean;
}

export interface AuthContext {
  kind: 'user' | 'guest';
  identityKey: string;
  uid?: string;
  userId?: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
  provider?: string;
  entitlement?: ContractEntitlement;
  isAdmin: boolean;
}

export interface AdminContext {
  email: string;
  iat?: number;
  exp?: number;
}

export interface LimitInfo {
  limit: number;
  used: number;
  remaining: number;
}

export interface VerifiedPurchase {
  plan: Exclude<Plan, 'none'>;
  productId: BillingProductId;
  expiresAt: Date | null;
  source: 'google_play' | 'app_store';
  transactionId: string;
  originalTransactionId: string | null;
  packageName: string | null;
}

/* -------------------------------------------------------------------------- */
/* Zod schemas used by route validation                                       */
/* -------------------------------------------------------------------------- */

export const generateSchema = z.object({
  platform: z.string().trim().min(1).max(64),
  contentType: z.enum(CONTENT_TYPES),
  topic: z.string().trim().min(1).max(500),
  description: z.string().trim().max(4000).optional().default(''),
  audience: z.string().trim().max(120).optional().default(''),
  niche: z.string().trim().max(80).optional().default(''),
  language: z.string().trim().min(1).max(60),
  tone: z.enum(TONES),
  keyword: z.string().trim().max(200).optional().default(''),
  length: z.enum(LENGTHS),
  variation: z.number().int().min(0).max(5).optional().default(0),
});

export type GenerateInput = z.infer<typeof generateSchema>;

export const sessionSchema = z
  .object({
    displayName: z.string().trim().max(120).optional(),
    photoURL: z.string().trim().max(2048).optional(),
  })
  .default({});

export const historyQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const idParamSchema = z.object({ id: z.string().min(1) });

export const billingSchema = z.object({
  platform: z.enum(['android', 'ios']),
  productId: z.enum(BILLING_PRODUCT_IDS),
  purchaseToken: z.string().trim().max(4096).optional().default(''),
  packageName: z.string().trim().max(200).optional().default(''),
  transactionId: z.string().trim().max(256).optional().default(''),
  receipt: z.string().trim().max(200_000).optional().default(''),
});

export type BillingInput = z.infer<typeof billingSchema>;

export const adminLoginSchema = z.object({
  email: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

const platformLimitsSchema = z.object({
  title: z.coerce.number().int().min(1).max(20000),
  description: z.coerce.number().int().min(1).max(100000),
  tagsCount: z.coerce.number().int().min(0).max(100),
  tagsChars: z.coerce.number().int().min(1).max(20000),
  hashtagsMin: z.coerce.number().int().min(0).max(50),
  hashtagsMax: z.coerce.number().int().min(0).max(50),
});

export const platformSchema = z.object({
  platformId: z.string().trim().min(1).max(64).optional(),
  name: z.string().trim().min(1).max(120),
  icon: z.string().trim().min(1).max(64),
  tagStyle: z.enum(TAG_STYLES),
  defaultTagCount: z.coerce.number().int().min(0).max(100),
  limits: platformLimitsSchema,
  promptGuidance: z.string().trim().max(8000).optional().default(''),
  bestPractices: z.array(z.string().trim().min(1)).max(50).optional().default([]),
  bannedExamples: z.array(z.string().trim().min(1)).max(100).optional().default([]),
  active: z.boolean().optional().default(true),
});

export const platformUpdateSchema = platformSchema.partial();

export const promptSchema = z.object({
  platformId: z.string().trim().min(1).max(64),
  systemPrompt: z.string().trim().min(1).max(20000),
  userTemplate: z.string().trim().max(20000).optional().default(''),
  model: z.string().trim().max(120).nullable().optional().default(null),
  temperature: z.coerce.number().min(0).max(2).optional().default(0.7),
  maxTokens: z.coerce.number().int().min(64).max(16000).optional().default(1600),
  active: z.boolean().optional().default(true),
});

export const promptUpdateSchema = promptSchema.partial();

export const adsUpdateSchema = z.object({
  enabled: z.boolean().optional(),
  provider: z.string().trim().min(1).max(64).optional(),
  bannerAndroid: z.string().trim().max(2048).optional(),
  bannerIos: z.string().trim().max(2048).optional(),
  interstitialAndroid: z.string().trim().max(2048).optional(),
  interstitialIos: z.string().trim().max(2048).optional(),
  interstitialEveryNGenerations: z.coerce.number().int().min(0).max(1000).optional(),
  dailyLimits: z
    .object({
      guestDaily: z.coerce.number().int().min(0).max(100000).optional(),
      freeDaily: z.coerce.number().int().min(0).max(100000).optional(),
      premiumDaily: z.coerce.number().int().min(0).max(100000).optional(),
    })
    .optional(),
  customBannedTags: z.array(z.string().trim().min(1).max(120)).max(2000).optional(),
  minAppVersion: z
    .object({
      android: z.coerce.number().int().min(0).max(100000).optional(),
      ios: z.coerce.number().int().min(0).max(100000).optional(),
    })
    .optional(),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(5000),
  url: z.string().trim().max(2048).optional().default(''),
  priority: z.coerce.number().int().min(-100).max(100).optional().default(0),
  active: z.boolean().optional().default(true),
});

export const announcementUpdateSchema = announcementSchema.partial();

export const llmTestSchema = z.object({
  platformId: z.string().trim().min(1).max(64),
  topic: z.string().trim().min(1).max(500),
});

export const usageQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional().default(30),
});

export const userSearchSchema = z.object({
  search: z.string().trim().max(200).optional().default(''),
});

export const llmOutputSchema = z.object({
  titles: z.array(z.string().trim().min(1)).max(10).default([]),
  tags: z.array(z.string().trim().min(1)).max(60).default([]),
  hashtags: z.array(z.string().trim().min(1)).max(40).default([]),
  keywords: z
    .object({
      primary: z.array(z.string().trim().min(1)).max(20).default([]),
      secondary: z.array(z.string().trim().min(1)).max(20).default([]),
      longTail: z.array(z.string().trim().min(1)).max(20).default([]),
    })
    .default({ primary: [], secondary: [], longTail: [] }),
  description: z.string().default(''),
  hook: z.string().default(''),
  cta: z.string().default(''),
});

export type LlmOutput = z.infer<typeof llmOutputSchema>;

/* -------------------------------------------------------------------------- */
/* Express request augmentation                                               */
/* -------------------------------------------------------------------------- */

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      admin?: AdminContext;
      validatedBody?: unknown;
      validatedQuery?: unknown;
      validatedParams?: unknown;
      limitInfo?: LimitInfo;
    }
  }
}
