import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers["x-device-id"]',
      'req.headers.cookie',
      'apiKey',
      'privateKey',
      'purchaseToken',
      'receipt',
    ],
    remove: true,
  },
});
