import { createApp } from './app.js';
import { disconnectPrisma } from './db.js';
import { env } from './env.js';
import { logger } from './logger.js';

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, nodeEnv: env.NODE_ENV }, 'Social media SEO API listening');
});

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down');
  const forceExit = setTimeout(() => process.exit(1), 10000);
  forceExit.unref();
  server.close(() => {
    disconnectPrisma()
      .catch((error) => logger.error({ err: error }, 'Prisma disconnect failed'))
      .finally(() => {
        clearTimeout(forceExit);
        process.exit(0);
      });
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
