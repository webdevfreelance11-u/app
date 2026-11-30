import { Router } from 'express';
import { prisma } from '../db.js';
import { optionalAuth, requireUser } from '../middleware/auth.js';
import { AppError, asyncRoute } from '../middleware/error.js';
import { limitForAuth } from '../middleware/rateLimit.js';
import { validateParams, validateQuery } from '../middleware/validate.js';
import { getDailyLimits } from '../services/config.js';
import { toGenerationResult } from '../services/generation.js';
import { remainingForIdentity } from '../services/usage.js';
import { historyQuerySchema, idParamSchema } from '../types.js';

export const historyRouter = Router();

historyRouter.get(
  '/history',
  optionalAuth,
  requireUser,
  validateQuery(historyQuerySchema),
  asyncRoute(async (req, res) => {
    const { cursor, limit } = req.validatedQuery as { cursor?: string; limit: number };
    const userId = req.auth!.userId!;
    const rows = await prisma.generation.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);

    const dailyLimit = limitForAuth(req.auth, await getDailyLimits());
    const remainingToday = await remainingForIdentity(req.auth!.identityKey, dailyLimit);
    res.json({
      items: page.map((row) => toGenerationResult(row, remainingToday)),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    });
  }),
);

historyRouter.delete(
  '/history/:id',
  optionalAuth,
  requireUser,
  validateParams(idParamSchema),
  asyncRoute(async (req, res) => {
    const { id } = req.validatedParams as { id: string };
    const result = await prisma.generation.deleteMany({ where: { id, userId: req.auth!.userId! } });
    if (result.count === 0) throw new AppError(404, 'NOT_FOUND', 'That generation was not found.');
    res.status(204).end();
  }),
);
