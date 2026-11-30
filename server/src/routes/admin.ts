import { Router } from 'express';
import { prisma } from '../db.js';
import { env } from '../env.js';
import { reloadBannedTags } from '../config/banned-tags.js';
import { requireAdmin, signAdminToken, ADMIN_TOKEN_TTL_SECONDS } from '../middleware/admin.js';
import { AppError, asyncRoute } from '../middleware/error.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { DEFAULT_ADS_CONFIG, clearConfigCache, getAdsConfig } from '../services/config.js';
import { EMPTY_ENTITLEMENT, expireStaleEntitlements, toContractEntitlement } from '../services/entitlement.js';
import { testLlm } from '../services/llm.js';
import { dailyGenerationCounts } from '../services/usage.js';
import {
  adminLoginSchema,
  adsUpdateSchema,
  announcementSchema,
  announcementUpdateSchema,
  idParamSchema,
  llmTestSchema,
  platformSchema,
  platformUpdateSchema,
  promptSchema,
  promptUpdateSchema,
  usageQuerySchema,
  userSearchSchema,
  type PlatformLimits,
  type PlatformRule,
  type TagStyle,
} from '../types.js';
import { constantTimeEqual, isUuid, toContractProvider } from '../utils.js';

export const adminRouter = Router();

/* ----------------------------- admin login -------------------------------- */

adminRouter.post(
  '/admin/login',
  validateBody(adminLoginSchema),
  asyncRoute(async (req, res) => {
    const { email, password } = req.validatedBody as { email: string; password: string };
    const emailMatches = constantTimeEqual(email.toLowerCase(), env.ADMIN_EMAIL.toLowerCase());
    const passwordMatches = constantTimeEqual(password, env.ADMIN_PASSWORD);
    if (!emailMatches || !passwordMatches) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid admin credentials.');
    }
    res.json({ token: signAdminToken(email), expiresIn: ADMIN_TOKEN_TTL_SECONDS });
  }),
);

adminRouter.use(requireAdmin);

/* ------------------------------- helpers ---------------------------------- */

function toTagStyle(value: string): TagStyle {
  return value === 'comma' || value === 'hash' || value === 'inline' ? value : 'hash';
}

function platformRowToApi(row: {
  id: string;
  platformId: string;
  name: string;
  icon: string;
  tagStyle: string;
  defaultTagCount: number;
  limits: unknown;
  promptGuidance: string;
  bestPractices: unknown;
  bannedExamples: unknown;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  const rule: PlatformRule = {
    id: row.platformId,
    name: row.name,
    icon: row.icon,
    tagStyle: toTagStyle(row.tagStyle),
    defaultTagCount: row.defaultTagCount,
    limits: row.limits as PlatformLimits,
    promptGuidance: row.promptGuidance,
    bestPractices: Array.isArray(row.bestPractices) ? (row.bestPractices as string[]) : [],
    bannedExamples: Array.isArray(row.bannedExamples) ? (row.bannedExamples as string[]) : [],
  };
  return {
    ...rule,
    uuid: row.id,
    active: row.active,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'platform';
}

async function findPlatform(id: string) {
  if (isUuid(id)) return prisma.platformTemplate.findUnique({ where: { id } });
  return prisma.platformTemplate.findUnique({ where: { platformId: id } });
}

async function findPrompt(id: string) {
  if (isUuid(id)) return prisma.promptTemplate.findUnique({ where: { id } });
  return prisma.promptTemplate.findUnique({ where: { platformId: id } });
}

function notFound(resource: string): AppError {
  return new AppError(404, 'NOT_FOUND', `That ${resource} was not found.`);
}

/* ------------------------------- overview --------------------------------- */

adminRouter.get(
  '/admin/overview',
  asyncRoute(async (_req, res) => {
    await expireStaleEntitlements().catch(() => 0);
    const [userCount, generationCount, usageCount, activeEntitlements, recentUsage, recentUsers] = await Promise.all([
      prisma.user.count(),
      prisma.generation.count(),
      prisma.usageEvent.count(),
      prisma.entitlement.count({ where: { active: true } }),
      prisma.usageEvent.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { identityKey: true, kind: true, day: true, createdAt: true, metadata: true },
      }),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, email: true, displayName: true, photoURL: true, provider: true, createdAt: true },
      }),
    ]);
    res.json({
      counts: {
        users: userCount,
        generations: generationCount,
        usageEvents: usageCount,
        activeEntitlements,
      },
      recentUsage: recentUsage.map((event) => ({
        identityKey: event.identityKey,
        kind: event.kind,
        day: event.day.toISOString(),
        createdAt: event.createdAt.toISOString(),
        metadata: event.metadata,
      })),
      recentUsers: recentUsers.map((user) => ({
        id: user.id,
        email: user.email ?? '',
        displayName: user.displayName,
        photoURL: user.photoURL,
        provider: toContractProvider(user.provider),
        createdAt: user.createdAt.toISOString(),
      })),
    });
  }),
);

/* --------------------------- platform templates ---------------------------- */

adminRouter.get(
  '/admin/platforms',
  asyncRoute(async (_req, res) => {
    const rows = await prisma.platformTemplate.findMany({ orderBy: { name: 'asc' } });
    res.json(rows.map(platformRowToApi));
  }),
);

adminRouter.post(
  '/admin/platforms',
  validateBody(platformSchema),
  asyncRoute(async (req, res) => {
    const body = req.validatedBody as ReturnType<typeof platformSchema.parse>;
    const platformId = body.platformId || slugify(body.name);
    const row = await prisma.platformTemplate.create({
      data: {
        platformId,
        name: body.name,
        icon: body.icon,
        tagStyle: body.tagStyle,
        defaultTagCount: body.defaultTagCount,
        limits: body.limits,
        promptGuidance: body.promptGuidance,
        bestPractices: body.bestPractices,
        bannedExamples: body.bannedExamples,
        active: body.active,
      },
    });
    clearConfigCache();
    res.status(201).json(platformRowToApi(row));
  }),
);

adminRouter.put(
  '/admin/platforms/:id',
  validateParams(idParamSchema),
  validateBody(platformUpdateSchema),
  asyncRoute(async (req, res) => {
    const { id } = req.validatedParams as { id: string };
    const existing = await findPlatform(id);
    if (!existing) throw notFound('platform');
    const patch = req.validatedBody as Partial<ReturnType<typeof platformSchema.parse>>;
    const row = await prisma.platformTemplate.update({
      where: { id: existing.id },
      data: {
        platformId: patch.platformId ?? existing.platformId,
        name: patch.name ?? existing.name,
        icon: patch.icon ?? existing.icon,
        tagStyle: patch.tagStyle ?? existing.tagStyle,
        defaultTagCount: patch.defaultTagCount ?? existing.defaultTagCount,
        limits: patch.limits ?? (existing.limits as object),
        promptGuidance: patch.promptGuidance ?? existing.promptGuidance,
        bestPractices: patch.bestPractices ?? existing.bestPractices,
        bannedExamples: patch.bannedExamples ?? existing.bannedExamples,
        active: patch.active ?? existing.active,
      },
    });
    clearConfigCache();
    res.json(platformRowToApi(row));
  }),
);

adminRouter.delete(
  '/admin/platforms/:id',
  validateParams(idParamSchema),
  asyncRoute(async (req, res) => {
    const { id } = req.validatedParams as { id: string };
    const existing = await findPlatform(id);
    if (!existing) throw notFound('platform');
    await prisma.platformTemplate.delete({ where: { id: existing.id } });
    clearConfigCache();
    res.status(204).end();
  }),
);

/* ---------------------------- prompt templates ---------------------------- */

adminRouter.get(
  '/admin/prompts',
  asyncRoute(async (_req, res) => {
    const rows = await prisma.promptTemplate.findMany({ orderBy: { platformId: 'asc' } });
    res.json(
      rows.map((row) => ({
        id: row.id,
        platformId: row.platformId,
        systemPrompt: row.systemPrompt,
        userTemplate: row.userTemplate,
        model: row.model,
        temperature: row.temperature,
        maxTokens: row.maxTokens,
        active: row.active,
      })),
    );
  }),
);

adminRouter.post(
  '/admin/prompts',
  validateBody(promptSchema),
  asyncRoute(async (req, res) => {
    const body = req.validatedBody as ReturnType<typeof promptSchema.parse>;
    const row = await prisma.promptTemplate.create({
      data: {
        platformId: body.platformId,
        systemPrompt: body.systemPrompt,
        userTemplate: body.userTemplate,
        model: body.model ?? null,
        temperature: body.temperature,
        maxTokens: body.maxTokens,
        active: body.active,
      },
    });
    res.status(201).json(row);
  }),
);

adminRouter.put(
  '/admin/prompts/:id',
  validateParams(idParamSchema),
  validateBody(promptUpdateSchema),
  asyncRoute(async (req, res) => {
    const { id } = req.validatedParams as { id: string };
    const existing = await findPrompt(id);
    if (!existing) throw notFound('prompt template');
    const patch = req.validatedBody as Partial<ReturnType<typeof promptSchema.parse>>;
    const row = await prisma.promptTemplate.update({
      where: { id: existing.id },
      data: {
        platformId: patch.platformId ?? existing.platformId,
        systemPrompt: patch.systemPrompt ?? existing.systemPrompt,
        userTemplate: patch.userTemplate ?? existing.userTemplate,
        model: patch.model === undefined ? existing.model : patch.model,
        temperature: patch.temperature ?? existing.temperature,
        maxTokens: patch.maxTokens ?? existing.maxTokens,
        active: patch.active ?? existing.active,
      },
    });
    res.json(row);
  }),
);

adminRouter.delete(
  '/admin/prompts/:id',
  validateParams(idParamSchema),
  asyncRoute(async (req, res) => {
    const { id } = req.validatedParams as { id: string };
    const existing = await findPrompt(id);
    if (!existing) throw notFound('prompt template');
    await prisma.promptTemplate.delete({ where: { id: existing.id } });
    res.status(204).end();
  }),
);

/* -------------------------------- ads config ------------------------------ */

adminRouter.get(
  '/admin/ads',
  asyncRoute(async (_req, res) => {
    res.json(await getAdsConfig());
  }),
);

adminRouter.put(
  '/admin/ads',
  validateBody(adsUpdateSchema),
  asyncRoute(async (req, res) => {
    const patch = req.validatedBody as ReturnType<typeof adsUpdateSchema.parse>;
    const current = await prisma.adsConfig.findFirst({ orderBy: { createdAt: 'asc' } });
    const base = current
      ? {
          enabled: current.enabled,
          provider: current.provider,
          bannerAndroid: current.bannerAndroid,
          bannerIos: current.bannerIos,
          interstitialAndroid: current.interstitialAndroid,
          interstitialIos: current.interstitialIos,
          interstitialEveryNGenerations: current.interstitialEveryNGenerations,
          dailyLimits: {
            guestDaily: Number((current.dailyLimits as { guestDaily?: number }).guestDaily ?? DEFAULT_ADS_CONFIG.dailyLimits.guestDaily),
            freeDaily: Number((current.dailyLimits as { freeDaily?: number }).freeDaily ?? DEFAULT_ADS_CONFIG.dailyLimits.freeDaily),
            premiumDaily: Number((current.dailyLimits as { premiumDaily?: number }).premiumDaily ?? DEFAULT_ADS_CONFIG.dailyLimits.premiumDaily),
          },
          customBannedTags: Array.isArray(current.customBannedTags) ? (current.customBannedTags as string[]) : [],
          minAppVersion: (current.minAppVersion ?? DEFAULT_ADS_CONFIG.minAppVersion) as { android: number; ios: number },
        }
      : {
          enabled: DEFAULT_ADS_CONFIG.enabled,
          provider: DEFAULT_ADS_CONFIG.provider,
          bannerAndroid: DEFAULT_ADS_CONFIG.bannerAndroid,
          bannerIos: DEFAULT_ADS_CONFIG.bannerIos,
          interstitialAndroid: DEFAULT_ADS_CONFIG.interstitialAndroid,
          interstitialIos: DEFAULT_ADS_CONFIG.interstitialIos,
          interstitialEveryNGenerations: DEFAULT_ADS_CONFIG.interstitialEveryNGenerations,
          dailyLimits: { ...DEFAULT_ADS_CONFIG.dailyLimits },
          customBannedTags: [] as string[],
          minAppVersion: { ...DEFAULT_ADS_CONFIG.minAppVersion },
        };

    const data = {
      enabled: patch.enabled ?? base.enabled,
      provider: patch.provider ?? base.provider,
      bannerAndroid: patch.bannerAndroid ?? base.bannerAndroid,
      bannerIos: patch.bannerIos ?? base.bannerIos,
      interstitialAndroid: patch.interstitialAndroid ?? base.interstitialAndroid,
      interstitialIos: patch.interstitialIos ?? base.interstitialIos,
      interstitialEveryNGenerations: patch.interstitialEveryNGenerations ?? base.interstitialEveryNGenerations,
      dailyLimits: {
        guestDaily: patch.dailyLimits?.guestDaily ?? base.dailyLimits.guestDaily,
        freeDaily: patch.dailyLimits?.freeDaily ?? base.dailyLimits.freeDaily,
        premiumDaily: patch.dailyLimits?.premiumDaily ?? base.dailyLimits.premiumDaily,
      },
      customBannedTags: patch.customBannedTags ?? base.customBannedTags,
      minAppVersion: {
        android: patch.minAppVersion?.android ?? base.minAppVersion.android,
        ios: patch.minAppVersion?.ios ?? base.minAppVersion.ios,
      },
    };

    if (current) {
      await prisma.adsConfig.update({ where: { id: current.id }, data });
    } else {
      await prisma.adsConfig.create({ data });
    }
    clearConfigCache();
    res.json(await getAdsConfig());
  }),
);

/* ------------------------------ announcements ----------------------------- */

adminRouter.get(
  '/admin/announcements',
  asyncRoute(async (_req, res) => {
    const rows = await prisma.announcement.findMany({ orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }] });
    res.json(
      rows.map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        url: row.url,
        priority: row.priority,
        active: row.active,
        createdAt: row.createdAt.toISOString(),
      })),
    );
  }),
);

adminRouter.post(
  '/admin/announcements',
  validateBody(announcementSchema),
  asyncRoute(async (req, res) => {
    const body = req.validatedBody as ReturnType<typeof announcementSchema.parse>;
    const row = await prisma.announcement.create({ data: body });
    clearConfigCache();
    res.status(201).json({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
  }),
);

adminRouter.put(
  '/admin/announcements/:id',
  validateParams(idParamSchema),
  validateBody(announcementUpdateSchema),
  asyncRoute(async (req, res) => {
    const { id } = req.validatedParams as { id: string };
    const patch = req.validatedBody as Partial<ReturnType<typeof announcementSchema.parse>>;
    const existing = await prisma.announcement.findUnique({ where: { id: isUuid(id) ? id : '00000000-0000-0000-0000-000000000000' } });
    if (!existing) throw notFound('announcement');
    const row = await prisma.announcement.update({
      where: { id: existing.id },
      data: {
        title: patch.title ?? existing.title,
        body: patch.body ?? existing.body,
        url: patch.url ?? existing.url,
        priority: patch.priority ?? existing.priority,
        active: patch.active ?? existing.active,
      },
    });
    clearConfigCache();
    res.json({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
  }),
);

adminRouter.delete(
  '/admin/announcements/:id',
  validateParams(idParamSchema),
  asyncRoute(async (req, res) => {
    const { id } = req.validatedParams as { id: string };
    if (!isUuid(id)) throw notFound('announcement');
    const existing = await prisma.announcement.findUnique({ where: { id } });
    if (!existing) throw notFound('announcement');
    await prisma.announcement.delete({ where: { id } });
    clearConfigCache();
    res.status(204).end();
  }),
);

/* ---------------------------- users and usage ----------------------------- */

adminRouter.get(
  '/admin/users',
  validateQuery(userSearchSchema),
  asyncRoute(async (req, res) => {
    const { search } = req.validatedQuery as { search: string };
    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' as const } },
            { displayName: { contains: search, mode: 'insensitive' as const } },
            { firebaseUid: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};
    const rows = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { entitlement: true, _count: { select: { usageEvents: true } } },
    });
    res.json({
      items: rows.map((user) => ({
        id: user.id,
        email: user.email ?? '',
        displayName: user.displayName,
        photoURL: user.photoURL,
        provider: toContractProvider(user.provider),
        createdAt: user.createdAt.toISOString(),
        entitlement: user.entitlement ? toContractEntitlement(user.entitlement) : EMPTY_ENTITLEMENT,
        usageCount: user._count.usageEvents,
      })),
    });
  }),
);

adminRouter.get(
  '/admin/usage',
  validateQuery(usageQuerySchema),
  asyncRoute(async (req, res) => {
    const { days } = req.validatedQuery as { days: number };
    res.json({ days, items: await dailyGenerationCounts(days) });
  }),
);

/* ------------------------------- LLM test --------------------------------- */

adminRouter.post(
  '/admin/llm/test',
  validateBody(llmTestSchema),
  asyncRoute(async (req, res) => {
    const { platformId, topic } = req.validatedBody as { platformId: string; topic: string };
    const where = isUuid(platformId) ? { OR: [{ platformId }, { id: platformId }] } : { platformId };
    const platform = await prisma.platformTemplate.findFirst({ where });
    if (!platform) throw notFound('platform');
    const rule: PlatformRule = {
      id: platform.platformId,
      name: platform.name,
      icon: platform.icon,
      tagStyle: toTagStyle(platform.tagStyle),
      defaultTagCount: platform.defaultTagCount,
      limits: platform.limits as PlatformLimits,
      promptGuidance: platform.promptGuidance,
      bestPractices: Array.isArray(platform.bestPractices) ? (platform.bestPractices as string[]) : [],
      bannedExamples: Array.isArray(platform.bannedExamples) ? (platform.bannedExamples as string[]) : [],
    };
    res.json(await testLlm(rule, topic));
  }),
);

/* ---------------------------- banned tag reload --------------------------- */

adminRouter.post(
  '/admin/banned-tags/reload',
  asyncRoute(async (_req, res) => {
    const tags = reloadBannedTags();
    res.json({ ok: true, count: tags.length });
  }),
);
