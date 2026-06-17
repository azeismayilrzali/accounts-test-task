import { Router } from 'express';
import type { Db } from 'mongodb';
import { createAccountRouter } from '../accounts/account.routes.js';
import { success } from '../shared/api-response.js';

export function createRouter(db: Db): Router {
  const router = Router();

  router.get('/health', async (_req, res) => {
    await db.command({ ping: 1 });
    res.json(success({ status: 'ok', db: 'connected' }));
  });

  router.use('/api/v1/accounts', createAccountRouter(db));

  return router;
}
