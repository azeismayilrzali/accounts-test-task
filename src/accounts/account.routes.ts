import { Router } from 'express';
import type { Db } from 'mongodb';
import { validate } from '../middleware/validate.js';
import { AccountController } from './account.controller.js';
import { AccountRepository } from './account.repository.js';
import { AccountService } from './account.service.js';
import {
  createAccountSchema,
  idParamSchema,
  listAccountsQuerySchema,
  updateAccountSchema,
} from './account.schema.js';

export function createAccountRouter(db: Db): Router {
  const repository = new AccountRepository(db);
  const service = new AccountService(repository);
  const controller = new AccountController(service);

  const router = Router();

  router.post('/', validate(createAccountSchema, 'body'), controller.create);
  router.get('/', validate(listAccountsQuerySchema, 'query'), controller.list);
  router.get('/:id', validate(idParamSchema, 'params'), controller.getById);
  router.patch(
    '/:id',
    validate(idParamSchema, 'params'),
    validate(updateAccountSchema, 'body'),
    controller.update,
  );
  router.delete('/:id', validate(idParamSchema, 'params'), controller.delete);

  return router;
}
