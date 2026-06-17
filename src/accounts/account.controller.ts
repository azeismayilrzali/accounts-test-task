import type { RequestHandler } from 'express';
import { success } from '../shared/api-response.js';
import { HttpStatus } from '../shared/http-status.js';
import type { AccountService } from './account.service.js';
import type {
  CreateAccountInput,
  ListAccountsQuery,
  UpdateAccountInput,
} from './account.schema.js';

/**
 * Translates HTTP requests into service calls. Request data is read from
 * `res.locals`, where the validation middleware has placed the parsed values.
 */
export class AccountController {
  constructor(private readonly service: AccountService) {}

  create: RequestHandler = async (_req, res) => {
    const input = res.locals.body as CreateAccountInput;
    const account = await this.service.create(input);
    res.status(HttpStatus.CREATED).json(success(account));
  };

  list: RequestHandler = async (_req, res) => {
    const query = res.locals.query as ListAccountsQuery;
    const { items, pagination } = await this.service.list(query);
    res.status(HttpStatus.OK).json(success(items, { pagination }));
  };

  getById: RequestHandler = async (_req, res) => {
    const { id } = res.locals.params as { id: string };
    const account = await this.service.getById(id);
    res.status(HttpStatus.OK).json(success(account));
  };

  update: RequestHandler = async (_req, res) => {
    const { id } = res.locals.params as { id: string };
    const input = res.locals.body as UpdateAccountInput;
    const account = await this.service.update(id, input);
    res.status(HttpStatus.OK).json(success(account));
  };

  delete: RequestHandler = async (_req, res) => {
    const { id } = res.locals.params as { id: string };
    await this.service.delete(id);
    res.status(HttpStatus.NO_CONTENT).send();
  };
}
