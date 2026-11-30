import { readFileSync } from 'node:fs';
import { logger } from '../logger.js';
import { findSharedFile, toHashtagToken, uniqueStrings } from '../utils.js';

/**
 * The canonical global blocklist lives in ../../shared/banned-hashtags.json.
 * It is read at process start (and can be reloaded with reloadBannedTags()) so
 * editing that file only requires a server restart, not a database migration.
 * Admins can add extra tags through PUT /v1/admin/ads (customBannedTags).
 */
const FALLBACK_BANNED_TAGS = [
  'fyp',
  'foryou',
  'foryoupage',
  'viral',
  'trending',
  'explore',
  'explorepage',
  'likeforlike',
  'like4like',
  'followforfollow',
  'follow4follow',
  'f4f',
  'followme',
  'followback',
  'followers',
  'likes',
  'likeandshare',
  'tagsforlikes',
  'instagood',
  'sharethis',
  'giveaway',
  'freefollowers',
  'buylikes',
  'buyviews',
  'spam',
  'seo',
  'keywords',
  'subscribe',
  'subscribers',
  'hiringnow',
  'jobs',
  'best',
  'top',
  'top10',
  'makemoney',
];

interface BannedTagsFile {
  note?: string;
  tags?: string[];
}

let bannedTags: string[] = [];

function normalizeTag(value: string): string {
  return toHashtagToken(value).toLowerCase();
}

export function reloadBannedTags(): string[] {
  const filePath = findSharedFile('banned-hashtags.json');
  if (!filePath) {
    logger.warn('shared/banned-hashtags.json not found; using the built-in safety blocklist');
    bannedTags = FALLBACK_BANNED_TAGS.map(normalizeTag);
    return [...bannedTags];
  }
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as BannedTagsFile;
    const tags = Array.isArray(parsed.tags) ? parsed.tags : [];
    bannedTags = uniqueStrings(tags.map(normalizeTag).filter(Boolean));
    if (bannedTags.length === 0) throw new Error('blocklist is empty');
    logger.info({ count: bannedTags.length }, 'Loaded banned hashtags');
  } catch (error) {
    logger.error({ err: error }, 'Failed to load banned hashtags; using the built-in safety blocklist');
    bannedTags = FALLBACK_BANNED_TAGS.map(normalizeTag);
  }
  return [...bannedTags];
}

export function getBannedTags(): string[] {
  if (bannedTags.length === 0) return reloadBannedTags();
  return bannedTags;
}

export function isGloballyBanned(tag: string): boolean {
  const normalized = normalizeTag(tag);
  return normalized.length > 0 && getBannedTags().includes(normalized);
}
