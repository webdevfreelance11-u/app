import { Router } from 'express';
import { asyncRoute } from '../middleware/error.js';
import { getPlatformRules, getPublicAnnouncements, getPublicConfig } from '../services/config.js';

export const publicRouter = Router();

publicRouter.get('/healthz', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

publicRouter.get(
  '/config',
  asyncRoute(async (_req, res) => {
    res.json(await getPublicConfig());
  }),
);

publicRouter.get(
  '/platforms',
  asyncRoute(async (_req, res) => {
    res.json(await getPlatformRules());
  }),
);

publicRouter.get(
  '/announcements',
  asyncRoute(async (_req, res) => {
    res.json({ items: await getPublicAnnouncements() });
  }),
);
