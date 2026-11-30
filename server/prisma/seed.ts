import { PrismaClient } from '@prisma/client';
import { readSharedJson } from '../src/utils.js';

const prisma = new PrismaClient();

interface SharedPlatform {
  id: string;
  name: string;
  icon: string;
  tagStyle: string;
  defaultTagCount: number;
  limits: Record<string, number>;
  promptGuidance: string;
  bestPractices: string[];
  bannedExamples: string[];
}

interface SharedRulesFile {
  platforms: SharedPlatform[];
}

const DEFAULT_SYSTEM_PROMPT = (name: string, guidance: string, best: string[], banned: string[]): string =>
  [
    `You are a social media SEO copywriter specialising in ${name}.`,
    guidance,
    `Follow these practices: ${best.join('; ')}.`,
    `Never use these spammy examples: ${banned.join(', ')}.`,
    'Return only the required JSON object with titles, tags, hashtags, keywords, description, hook and cta.',
  ].join('\n');

const DEFAULT_USER_TEMPLATE =
  'Create {{length}} {{language}} {{contentType}} content about "{{topic}}". ' +
  'Main keyword: "{{keyword}}". Audience: "{{audience}}". Niche: "{{niche}}". Tone: {{tone}}. Variation {{variation}}.';

const DEFAULT_ADS = {
  enabled: true,
  provider: 'admob',
  bannerAndroid: 'ca-app-pub-3940256099942544/6300978111',
  bannerIos: 'ca-app-pub-3940256099942544/2934735716',
  interstitialAndroid: 'ca-app-pub-3940256099942544/1033173712',
  interstitialIos: 'ca-app-pub-3940256099942544/4411468910',
  interstitialEveryNGenerations: 3,
  dailyLimits: { guestDaily: 8, freeDaily: 25, premiumDaily: 500 },
  minAppVersion: { android: 1, ios: 1 },
};

async function main(): Promise<void> {
  const rules = readSharedJson<SharedRulesFile>('platform-rules.json');
  if (!rules || !Array.isArray(rules.platforms) || rules.platforms.length === 0) {
    throw new Error('Could not read shared/platform-rules.json. Run the seed from the repository root or server/ directory.');
  }

  for (const platform of rules.platforms) {
    await prisma.platformTemplate.upsert({
      where: { platformId: platform.id },
      create: {
        platformId: platform.id,
        name: platform.name,
        icon: platform.icon,
        tagStyle: platform.tagStyle,
        defaultTagCount: platform.defaultTagCount,
        limits: platform.limits,
        promptGuidance: platform.promptGuidance,
        bestPractices: platform.bestPractices,
        bannedExamples: platform.bannedExamples,
        active: true,
      },
      update: {
        name: platform.name,
        icon: platform.icon,
        tagStyle: platform.tagStyle,
        defaultTagCount: platform.defaultTagCount,
        limits: platform.limits,
        promptGuidance: platform.promptGuidance,
        bestPractices: platform.bestPractices,
        bannedExamples: platform.bannedExamples,
      },
    });

    await prisma.promptTemplate.upsert({
      where: { platformId: platform.id },
      create: {
        platformId: platform.id,
        systemPrompt: DEFAULT_SYSTEM_PROMPT(
          platform.name,
          platform.promptGuidance,
          platform.bestPractices,
          platform.bannedExamples,
        ),
        userTemplate: DEFAULT_USER_TEMPLATE,
        model: null,
        temperature: 0.7,
        maxTokens: 1600,
        active: true,
      },
      update: {},
    });
  }

  await prisma.promptTemplate.upsert({
    where: { platformId: 'global' },
    create: {
      platformId: 'global',
      systemPrompt:
        'You are a careful social media SEO copywriter. Write original, useful, non-spammy content, ' +
        'respect all platform limits, and return only the required JSON object.',
      userTemplate: DEFAULT_USER_TEMPLATE,
      model: null,
      temperature: 0.7,
      maxTokens: 1600,
      active: true,
    },
    update: {},
  });

  // The global blocklist file is read at runtime by src/config/banned-tags.ts.
  // Storing a snapshot here makes it visible to admins; runtime code uses the union of both.
  const bannedFile = readSharedJson<{ tags?: string[] }>('banned-hashtags.json');
  const bannedTags = Array.isArray(bannedFile?.tags) ? bannedFile!.tags! : [];

  const existingAds = await prisma.adsConfig.findFirst({ orderBy: { createdAt: 'asc' } });
  const adsData = {
    ...DEFAULT_ADS,
    customBannedTags: bannedTags,
    dailyLimits: DEFAULT_ADS.dailyLimits,
    minAppVersion: DEFAULT_ADS.minAppVersion,
  };
  if (existingAds) {
    await prisma.adsConfig.update({ where: { id: existingAds.id }, data: adsData });
  } else {
    await prisma.adsConfig.create({ data: adsData });
  }

  const announcementCount = await prisma.announcement.count();
  if (announcementCount === 0) {
    await prisma.announcement.createMany({
      data: [
        {
          title: 'Welcome to Social media SEO',
          body: 'Generate platform-ready tags, keywords and captions in seconds.',
          url: '',
          priority: 10,
          active: true,
        },
        {
          title: 'Tip: add your main keyword',
          body: 'A specific main keyword produces sharper titles and better hashtag suggestions.',
          url: '',
          priority: 1,
          active: true,
        },
      ],
    });
  }

  console.log(
    `Seeded ${rules.platforms.length} platforms, prompts, ads config and announcements (${bannedTags.length} banned tags).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
