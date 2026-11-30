import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).optional().default('development'),
  LOG_LEVEL: z.string().trim().min(1).optional().default('info'),
  PORT: z.coerce.number().int().min(1).max(65535).optional().default(3000),

  DATABASE_URL: z.string().trim().min(1),

  ANTHROPIC_API_KEY: z.string().trim().optional().default(''),
  ANTHROPIC_MODEL: z.string().trim().min(1).optional().default('claude-sonnet-4-5-20250929'),
  LLM_TIMEOUT_MS: z.coerce.number().int().min(1000).optional().default(20000),
  LLM_MAX_RETRIES: z.coerce.number().int().min(0).max(5).optional().default(2),
  LLM_RETRY_DELAY_MS: z.coerce.number().int().min(0).optional().default(400),

  FIREBASE_PROJECT_ID: z.string().trim().optional().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().trim().optional().default(''),
  FIREBASE_PRIVATE_KEY: z
    .string()
    .optional()
    .default('')
    .transform((value) => value.replace(/\\n/g, '\n')),
  FIREBASE_STORAGE_BUCKET: z.string().trim().optional().default(''),

  JWT_ADMIN_SECRET: z.string().trim().min(16),
  ADMIN_EMAIL: z.string().trim().min(1),
  ADMIN_PASSWORD: z.string().min(1),

  PLAY_SERVICE_ACCOUNT_JSON: z.string().trim().optional().default(''),
  APPLE_ISSUER_ID: z.string().trim().optional().default(''),
  APPLE_KEY_ID: z.string().trim().optional().default(''),
  APPLE_PRIVATE_KEY: z
    .string()
    .optional()
    .default('')
    .transform((value) => {
      const decoded = value.trim().replace(/\\n/g, '\n');
      if (!decoded.includes('BEGIN PRIVATE KEY')) {
        try {
          return Buffer.from(decoded, 'base64').toString('utf8');
        } catch {
          return decoded;
        }
      }
      return decoded;
    }),
  APPLE_BUNDLE_ID: z.string().trim().optional().default(''),
  ANDROID_PACKAGE_NAME: z.string().trim().optional().default(''),

  ALLOWED_ORIGINS: z.string().trim().optional().default('*'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).optional().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).optional().default(120),
  RATE_LIMIT_ADMIN_MAX: z.coerce.number().int().min(1).optional().default(15),
  RATE_LIMIT_BILLING_MAX: z.coerce.number().int().min(1).optional().default(30),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`).join('\n');
  throw new Error(`Invalid server environment configuration:\n${issues}`);
}

export const env = parsed.data;

export function allowedOriginList(): string[] | true {
  const raw = env.ALLOWED_ORIGINS.trim();
  if (!raw || raw === '*') return true;
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function isFirebaseConfigured(): boolean {
  return Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY);
}

export function isGooglePlayConfigured(): boolean {
  return Boolean(env.PLAY_SERVICE_ACCOUNT_JSON);
}

export function isAppStoreConfigured(): boolean {
  return Boolean(env.APPLE_ISSUER_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY && env.APPLE_BUNDLE_ID);
}
