import type { GenerateInput, GenerationOutput, PlatformRule } from '../types.js';
import { toHashtagToken, uniqueStrings } from '../utils.js';

function words(value: string): string[] {
  return value
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 3)
    .slice(0, 12);
}

function titleIdeas(input: GenerateInput, variation: number): string[] {
  const subject = input.topic.trim();
  const niche = input.niche || 'Complete Guide';
  const audience = input.audience || 'Beginners';
  const ideas = [
    `${subject}: A ${input.tone} ${input.contentType} Guide`,
    `${subject} | ${niche} Made Simple`,
    `How to Master ${subject} (${audience})`,
    `${subject} Tips That Actually Help`,
    `${subject} Explained for ${audience}`,
    `The Practical ${input.contentType} Guide to ${subject}`,
    `${subject} Basics to Better Results`,
  ];
  const start = (variation * 2) % ideas.length;
  return [...ideas.slice(start), ...ideas.slice(0, start)];
}

function buildDescription(input: GenerateInput, platform: PlatformRule, variation: number): string {
  const keyword = input.keyword || input.topic;
  const subject = input.topic.trim();
  const audience = input.audience || 'your audience';
  const detail = input.description.trim() || `a clear, practical ${input.contentType} about ${subject}`;
  const extra =
    input.length === 'long'
      ? ` We cover the essentials, common mistakes, and simple next steps so ${audience} can apply this right away.`
      : input.length === 'medium'
        ? ` Expect useful examples and simple steps you can use right away.`
        : '';

  const variantsByPlatform: Record<string, string[]> = {
    youtube: [
      `${keyword} made simple. ${detail}. In this ${input.contentType} you will find a clear structure, practical examples, and key takeaways.${extra}`,
      `Looking for ${keyword}? This ${input.contentType} walks through ${subject} step by step with ${input.tone} explanations.${extra}`,
    ],
    tiktok: [
      `Stop scrolling if you want ${keyword}.\n\n${detail}.\n\nSave this and try it today.`,
      `Here is the quick version of ${subject}.\n\n${detail}.\n\nFollow for more ${input.niche || 'tips'}.`,
    ],
    facebook: [
      `Let us talk about ${subject}. ${detail}. What has worked for you? Share your thoughts below.`,
      `A quick thought on ${keyword}: ${detail}. Have you tried this? Tell us in the comments.`,
    ],
    instagram: [
      `${subject}, without the noise.\n\n${detail}.\n\nSave this for later and share it with someone who needs it.`,
      `Your quick guide to ${keyword}.\n\n${detail}.\n\nWhich tip are you trying first?`,
    ],
    threads: [
      `${keyword} in one thought: ${detail}. Curious how others approach it.`,
      `Small reminder about ${subject}: ${detail}. What would you add?`,
    ],
    x: [
      `${keyword}: ${detail}. One useful takeaway for ${audience}.`,
      `Most people overcomplicate ${subject}. Start with ${detail}.`,
    ],
    linkedin: [
      `A practical lesson from ${subject}: ${detail}.\n\nFor ${audience}, the value is in applying the basics consistently. ${extra}\n\nWhat would you add?`,
      `One insight worth sharing about ${keyword}: ${detail}.\n\nStrong fundamentals beat shortcuts every time.${extra}`,
    ],
    other: [
      `${subject}: ${detail}. ${extra}`.trim(),
      `A simple guide to ${keyword} for ${audience}. ${detail}.`,
    ],
  };

  const variants = variantsByPlatform[platform.id] ?? variantsByPlatform.other;
  return variants[variation % variants.length];
}

function buildTags(input: GenerateInput, platform: PlatformRule): string[] {
  const keyword = input.keyword.trim();
  const subject = input.topic.trim();
  const audience = input.audience.trim();
  const candidates = [
    keyword,
    subject,
    `${keyword} ${input.contentType}`.trim(),
    `${keyword} tips`.trim(),
    audience ? `${keyword} for ${audience}` : '',
    input.niche,
    input.contentType,
    ...words(subject),
    ...words(keyword),
  ].filter(Boolean);
  return uniqueStrings(candidates).slice(0, Math.max(platform.defaultTagCount, platform.limits.hashtagsMin));
}

function buildHashtags(tags: string[], input: GenerateInput, platform: PlatformRule): string[] {
  const candidates = [
    ...tags.map((tag) => toHashtagToken(tag)),
    ...words(input.topic),
    ...words(input.niche),
    toHashtagToken(`${input.keyword} ${input.niche}`),
  ];
  return uniqueStrings(candidates.filter(Boolean)).slice(0, platform.limits.hashtagsMax);
}

/** Deterministic engine used whenever Claude is unavailable or returns unusable JSON. */
export function generateFallback(input: GenerateInput, platform: PlatformRule): GenerationOutput {
  const variation = input.variation % 6;
  const keyword = input.keyword.trim() || input.topic.trim();
  const tags = buildTags(input, platform);
  const hashtags = buildHashtags(tags, input, platform);
  const audience = input.audience.trim();

  const hook =
    platform.id === 'tiktok' || platform.id === 'instagram'
      ? `Here is what nobody tells you about ${keyword}.`
      : '';
  const cta =
    platform.id === 'youtube'
      ? 'Subscribe for more practical lessons.'
      : platform.id === 'linkedin'
        ? 'Share your perspective in the comments.'
        : platform.id === 'facebook'
          ? 'What do you think? Let us know below.'
          : platform.id === 'x' || platform.id === 'threads'
            ? ''
            : 'Save this for later.';

  return {
    titles: titleIdeas(input, variation),
    tags,
    hashtags,
    keywords: {
      primary: uniqueStrings([keyword, input.topic.trim()]).slice(0, 3),
      secondary: tags.filter((tag) => tag !== keyword).slice(0, 6),
      longTail: uniqueStrings([
        `${keyword} for ${audience || 'beginners'}`,
        `${keyword} ${input.contentType} tips`,
        `${keyword} step by step guide`,
      ]).slice(0, 5),
    },
    description: buildDescription(input, platform, variation),
    hook,
    cta,
  };
}
