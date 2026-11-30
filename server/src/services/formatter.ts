import { getBannedTags } from '../config/banned-tags.js';
import type {
  GenerateInput,
  GenerationMeta,
  GenerationOutput,
  GenerationSource,
  KeywordGroups,
  PlatformRule,
} from '../types.js';
import { toHashtagToken, truncateText, uniqueStrings } from '../utils.js';

export interface FormatGenerationInput {
  platform: PlatformRule;
  input: GenerateInput;
  output: GenerationOutput;
  source: GenerationSource;
  customBannedTags?: string[];
}

export interface FormattedGeneration {
  output: GenerationOutput;
  meta: GenerationMeta;
}

function buildBannedSet(platform: PlatformRule, customBannedTags: string[]): Set<string> {
  const values = [
    ...getBannedTags(),
    ...platform.bannedExamples.map((example) => toHashtagToken(example)),
    ...customBannedTags,
  ];
  return new Set(values.map((value) => toHashtagToken(String(value)).toLowerCase()).filter(Boolean));
}

function isBanned(value: string, banned: Set<string>): boolean {
  const token = toHashtagToken(value).toLowerCase();
  return token.length > 0 && banned.has(token);
}

function tokensFromText(text: string): string[] {
  return text
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 3)
    .map((word) => toHashtagToken(word))
    .filter((word) => word.length >= 3);
}

function hashtagCandidates(input: GenerateInput, output: GenerationOutput, platform: PlatformRule): string[] {
  const sources = [
    input.keyword,
    input.topic,
    input.niche,
    input.audience,
    input.contentType,
    platform.name,
    ...output.tags,
    ...output.keywords.primary,
    ...output.keywords.secondary,
    ...output.titles,
  ].filter(Boolean);
  const words = sources.flatMap((source) => tokensFromText(source));
  const keywordWords = tokensFromText(`${input.keyword} ${input.topic}`);
  const pairs = keywordWords.slice(0, 4).flatMap((word, index) => {
    const next = keywordWords[index + 1];
    return next ? [toHashtagToken(`${word} ${next}`)] : [];
  });
  // A fixed pool of neutral (never banned) tokens guarantees the minimum count
  // even for very short or heavily blocklisted topics.
  const safePool = [
    'Inspiration',
    'Creative',
    'Community',
    'Daily',
    'Guide',
    'Tips',
    'Content',
    'Story',
    'Learning',
    'Ideas',
    'Growth',
    'Style',
  ];
  return uniqueStrings([...words, ...pairs, ...safePool]);
}

function titleVariant(index: number, input: GenerateInput): string {
  const subject = input.topic.trim();
  const variants = [
    `${subject} | ${input.niche || 'Complete Guide'}`,
    `${subject}: ${input.contentType} Tips`,
    `How to ${subject} (${input.tone} Guide)`,
    `${subject} Ideas for ${input.audience || 'Everyone'}`,
    `${subject} Explained Simply`,
  ];
  return variants[index % variants.length];
}

function defaultDescription(input: GenerateInput): string {
  const keyword = input.keyword || input.topic;
  const audience = input.audience ? ` for ${input.audience}` : '';
  return `${keyword}${audience}: ${input.description || `a practical ${input.contentType} about ${input.topic}`}.`;
}

function buildTagString(tagStyle: PlatformRule['tagStyle'], tags: string[], hashtags: string[]): string {
  return tagStyle === 'comma' ? tags.join(', ') : hashtags.join(' ');
}

/** Enforces every hard platform limit and produces meta.tagString / charCount. */
export function formatGeneration(params: FormatGenerationInput): FormattedGeneration {
  const { platform, input, source } = params;
  const limits = platform.limits;
  const banned = buildBannedSet(platform, params.customBannedTags ?? []);
  const truncated: string[] = [];
  const mark = (field: string) => {
    if (!truncated.includes(field)) truncated.push(field);
  };

  const output = params.output ?? {
    titles: [],
    tags: [],
    hashtags: [],
    keywords: { primary: [], secondary: [], longTail: [] },
    description: '',
    hook: '',
    cta: '',
  };

  /* Titles: 3-5 suggestions, each within the platform title limit. */
  const rawTitles = uniqueStrings(
    (output.titles ?? [])
      .map((value) => String(value).replace(/^#+/, '').trim())
      .filter((value) => value.length > 0 && !isBanned(value, banned)),
  );
  const titles: string[] = [];
  for (const raw of rawTitles) {
    const cut = truncateText(raw, limits.title);
    titles.push(cut.text);
    if (cut.truncated) mark('title');
    if (titles.length >= 5) break;
  }
  let variantIndex = 0;
  while (titles.length < 3) {
    let candidate = titleVariant(variantIndex++, input);
    while (titles.includes(candidate)) candidate = titleVariant(variantIndex++, input);
    const cut = truncateText(candidate, limits.title);
    titles.push(cut.text);
    if (cut.truncated) mark('title');
  }

  /* Tags and hashtags: remove banned/spammy values, clamp counts, pad to the minimum. */
  let tags = uniqueStrings(
    (output.tags ?? [])
      .map((value) => String(value).replace(/^#+/, '').trim())
      .filter((value) => value.length > 0 && !isBanned(value, banned)),
  ).slice(0, Math.max(0, limits.tagsCount));

  let hashtags = uniqueStrings(
    (output.hashtags ?? [])
      .map((value) => toHashtagToken(String(value)))
      .filter((value) => value.length > 0 && !isBanned(value, banned)),
  ).slice(0, Math.max(0, limits.hashtagsMax));

  if (hashtags.length > Math.max(0, limits.hashtagsMax)) mark('hashtags');
  if (tags.length > Math.max(0, limits.tagsCount)) mark('tags');

  if (hashtags.length < limits.hashtagsMin) {
    const existing = new Set(hashtags.map((tag) => tag.toLowerCase()));
    for (const candidate of hashtagCandidates(input, output, platform)) {
      if (hashtags.length >= limits.hashtagsMin) break;
      const key = candidate.toLowerCase();
      if (existing.has(key) || isBanned(candidate, banned)) continue;
      existing.add(key);
      hashtags.push(candidate);
    }
  }
  hashtags = hashtags.slice(0, Math.max(0, limits.hashtagsMax)).map((tag) => `#${tag}`);

  if (tags.length === 0) {
    const keyword = input.keyword || input.topic;
    tags = uniqueStrings([keyword, ...tokensFromText(input.topic), ...tokensFromText(input.niche)])
      .filter((tag) => !isBanned(tag, banned))
      .slice(0, Math.max(0, limits.tagsCount));
  }

  /* Description: hard character limit, with inline hashtags appended when required. */
  let descriptionBody = String(output.description ?? '').trim();
  if (!descriptionBody) descriptionBody = defaultDescription(input);

  const inlineStyle = platform.tagStyle === 'inline';
  const missingHashtags = inlineStyle
    ? hashtags.filter((tag) => !descriptionBody.toLowerCase().includes(tag.toLowerCase()))
    : [];
  const suffix = missingHashtags.join(' ');
  const bodyLimit = Math.max(0, limits.description - (suffix ? suffix.length + 1 : 0));
  const bodyCut = truncateText(descriptionBody, bodyLimit);
  if (bodyCut.truncated) mark('description');
  let description = bodyCut.text;
  if (suffix) description = `${description}${description ? ' ' : ''}${suffix}`.trim();
  if (description.length > limits.description) {
    description = truncateText(description, limits.description).text;
    mark('description');
  }

  /* Keywords: never suggest a banned term, keep the lists short and useful. */
  const cleanKeywords = (values: string[]): string[] =>
    uniqueStrings(
      values
        .map((value) => String(value).replace(/^#+/, '').trim())
        .filter((value) => value.length > 0 && !isBanned(value, banned)),
    ).slice(0, 8);
  const keywords: KeywordGroups = {
    primary: cleanKeywords(output.keywords?.primary ?? []),
    secondary: cleanKeywords(output.keywords?.secondary ?? []),
    longTail: cleanKeywords(output.keywords?.longTail ?? []),
  };
  if (keywords.primary.length === 0) {
    const primary = input.keyword || input.topic;
    if (!isBanned(primary, banned)) keywords.primary.push(primary);
  }

  /* Hook and CTA. TikTok always carries a hook. */
  let hook = String(output.hook ?? '').trim();
  if (!hook && platform.id === 'tiktok') {
    hook = truncateText(titles[0] || descriptionBody, 140).text;
  }
  hook = truncateText(hook, 200).text;
  let cta = String(output.cta ?? '').trim();
  if (!cta && platform.id !== 'x' && platform.id !== 'threads') {
    cta = platform.id === 'linkedin' ? 'Share your experience in the comments.' : 'Save this for later.';
  }
  cta = truncateText(cta, 200).text;

  /* tagString and its character budget. */
  let tagString = buildTagString(platform.tagStyle, tags, hashtags);
  const activeList = platform.tagStyle === 'comma' ? tags : hashtags;
  while (tagString.length > limits.tagsChars && activeList.length > 0) {
    activeList.pop();
    tagString = buildTagString(platform.tagStyle, tags, hashtags);
    mark('tags');
  }

  const meta: GenerationMeta = {
    tagStyle: platform.tagStyle,
    tagString,
    charCount: {
      title: titles[0]?.length ?? 0,
      description: description.length,
      tags: tagString.length,
    },
    limits: {
      title: limits.title,
      description: limits.description,
      tagsChars: limits.tagsChars,
    },
    source,
    truncated,
  };

  return {
    output: { titles, tags, hashtags, keywords, description, hook, cta },
    meta,
  };
}
