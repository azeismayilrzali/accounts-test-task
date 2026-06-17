import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Db } from 'mongodb';
import { pinoHttp } from 'pino-http';
import { createDocsRouter } from './docs/router.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFound } from './middleware/not-found.js';
import { createRouter } from './routes/index.js';
import { logger } from './shared/logger.js';

/**
 * Builds the Express application. Deliberately does not start listening so the
 * same app can be driven in-process by the test suite (supertest).
 */
export function createApp(db: Db): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  // Correlate every request with an id: reuse an inbound X-Request-Id when present
  // (so it propagates across services), otherwise generate one. The id is echoed
  // back as a response header and attached to each log line by pino.
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const inbound = req.headers['x-request-id'];
        const id = typeof inbound === 'string' && inbound ? inbound : randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
    }),
  );

  app.use(createDocsRouter());
  app.use(createRouter(db));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
