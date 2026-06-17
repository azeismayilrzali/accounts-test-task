import { createApp } from './app.js';
import { env } from './config/env.js';
import { close, connect } from './db/client.js';
import { ensureIndexes } from './db/indexes.js';
import { logger } from './shared/logger.js';

async function main(): Promise<void> {
  const db = await connect(env.MONGODB_URI, env.MONGODB_DB_NAME);
  await ensureIndexes(db);

  const app = createApp(db);
  const server = app.listen(env.PORT, () => {
    logger.info(`Accounts API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = (signal: string): void => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    server.close(() => {
      void close().finally(() => process.exit(0));
    });
    // Don't let a hung connection block shutdown indefinitely.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error) => {
  logger.error({ err: error }, 'Failed to start server');
  process.exit(1);
});
