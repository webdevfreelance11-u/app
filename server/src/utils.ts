import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function nowIso(date: Date = new Date()): string {
  return date.toISOString();
}

export function dayStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function uniqueStrings(values: string[], keyOf: (value: string) => string = (v) => v.toLowerCase()): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const key = keyOf(value);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(value);
    }
  }
  return result;
}

/** Returns a hashtag body without '#' and without whitespace or punctuation. */
export function toHashtagToken(raw: string): string {
  const words = raw
    .replace(/^#+/, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1));
  return words.join('').replace(/[^\p{L}\p{N}_]/gu, '');
}

export function truncateText(text: string, limit: number): { text: string; truncated: boolean } {
  const normalized = text.trim();
  if (limit <= 0) return { text: '', truncated: normalized.length > 0 };
  if (normalized.length <= limit) return { text: normalized, truncated: false };
  const slice = normalized.slice(0, limit);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(limit * 0.6) ? slice.slice(0, lastSpace) : slice;
  return { text: cut.trimEnd(), truncated: true };
}

export function parseJson<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function toProviderEnum(raw?: string | null): 'password' | 'google' | 'apple' | 'anonymous' {
  const value = (raw ?? '').toLowerCase();
  if (value.includes('google')) return 'google';
  if (value.includes('apple')) return 'apple';
  if (value && value !== 'anonymous') return 'password';
  return 'anonymous';
}

/** Maps an internal provider enum value to the contract's public string. */
export function toContractProvider(value: string): string {
  if (value === 'google') return 'google.com';
  if (value === 'apple') return 'apple.com';
  if (value === 'anonymous') return 'password';
  return value || 'password';
}

export function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  if (typeof value === 'string') {
    const parsed = parseJson<unknown>(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  }
  return [];
}

export function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === 'string') {
    const parsed = parseJson<Record<string, unknown>>(value);
    return parsed ?? {};
  }
  return {};
}

/** Locates a file in the repository's shared/ folder regardless of the launch directory. */
export function findSharedFile(fileName: string): string | null {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), '..', 'shared', fileName),
    path.resolve(process.cwd(), 'shared', fileName),
    path.resolve(here, '..', '..', 'shared', fileName),
    path.resolve(here, '..', '..', '..', 'shared', fileName),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

export function readSharedJson<T>(fileName: string): T | null {
  const filePath = findSharedFile(fileName);
  if (!filePath) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

export function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  const length = Math.max(left.length, right.length);
  const normalizedLeft = Buffer.alloc(length);
  const normalizedRight = Buffer.alloc(length);
  left.copy(normalizedLeft);
  right.copy(normalizedRight);
  return normalizedLeft.equals(normalizedRight) && left.length === right.length;
}
