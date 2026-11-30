import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { allowedOriginList, env } from './env.js';
import { logger } from './logger.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { billingRouter } from './routes/billing.js';
import { generateRouter } from './routes/generate.js';
import { historyRouter } from './routes/history.js';
import { publicRouter } from './routes/public.js';

function envelopeLimiter(max: number) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please wait a moment and try again.',
          details: { remainingToday: 0 },
        },
      });
    },
  });
}

export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOriginList(),
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Device-Id'],
      exposedHeaders: ['Retry-After', 'RateLimit-Remaining'],
    }),
  );
  app.use(pinoHttp({ logger, autoLogging: env.NODE_ENV !== 'test' }));
  app.use(express.json({ limit: '1mb' }));

  // Public routes (including healthz) are not included in the shared IP limiter.
  app.use('/v1', publicRouter);

  app.use('/v1', envelopeLimiter(env.RATE_LIMIT_MAX), authRouter);
  app.use('/v1', generateRouter);
  app.use('/v1', envelopeLimiter(env.RATE_LIMIT_MAX), historyRouter);
  app.use('/v1', envelopeLimiter(env.RATE_LIMIT_BILLING_MAX), billingRouter);
  app.use('/v1', envelopeLimiter(env.RATE_LIMIT_ADMIN_MAX), adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
