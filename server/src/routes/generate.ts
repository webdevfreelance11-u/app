import { Router } from 'express';
import { logger } from '../logger.js';
import { optionalAuth } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/error.js';
import { limitForAuth, enforceUsageLimit } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { prisma } from '../db.js';
import { generateFallback } from '../services/fallback.js';
import { formatGeneration } from '../services/formatter.js';
import { toGenerationResult } from '../services/generation.js';
import { generateWithLlm } from '../services/llm.js';
import { getCustomBannedTags, getDailyLimits, getPlatformRule, getPromptTemplate } from '../services/config.js';
import { recordUsageEvent, remainingForIdentity } from '../services/usage.js';
import { generateSchema, type GenerateInput, type GenerationOutput, type GenerationSource } from '../types.js';

export const generateRouter = Router();

generateRouter.post(
  '/generate',
  optionalAuth,
  enforceUsageLimit,
  validateBody(generateSchema),
  asyncRoute(async (req, res) => {
    const input = req.validatedBody as GenerateInput;
    const platform = await getPlatformRule(input.platform);
    if (!platform) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Unknown platform.', details: { platform: input.platform } },
      });
      return;
    }

    const template = (await getPromptTemplate(input.platform)) ?? (await getPromptTemplate('global'));
    let output: GenerationOutput;
    let source: GenerationSource;
    try {
      output = await generateWithLlm({ platform, input, template });
      source = 'llm';
    } catch (error) {
      logger.warn({ err: error, platform: input.platform }, 'Falling back to deterministic generation');
      output = generateFallback(input, platform);
      source = 'fallback';
    }

    const customBannedTags = await getCustomBannedTags();
    const formatted = formatGeneration({ platform, input, output, source, customBannedTags });

    const record = await prisma.generation.create({
      data: {
        userId: req.auth!.kind === 'user' ? req.auth!.userId! : null,
        identityKey: req.auth!.identityKey,
        platform: platform.id,
        input: { ...input },
        output: { ...formatted.output },
        meta: { ...formatted.meta },
        source,
      },
    });
    await recordUsageEvent({
      identityKey: req.auth!.identityKey,
      userId: req.auth!.kind === 'user' ? req.auth!.userId! : null,
      generationId: record.id,
      platform: platform.id,
      source,
    });

    const limits = await getDailyLimits();
    const dailyLimit = limitForAuth(req.auth, limits);
    const remainingToday = await remainingForIdentity(req.auth!.identityKey, dailyLimit);
    res.json(toGenerationResult(record, remainingToday));
  }),
);
