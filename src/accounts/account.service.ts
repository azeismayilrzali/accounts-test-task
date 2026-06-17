import { ObjectId, type Filter, type MongoServerError, type Sort } from 'mongodb';
import { ConflictError, NotFoundError } from '../shared/errors.js';
import type { PaginationMeta } from '../shared/api-response.js';
import { AccountRepository, type NewAccountDocument } from './account.repository.js';
import type {
  CreateAccountInput,
  ListAccountsQuery,
  UpdateAccountInput,
} from './account.schema.js';
import {
  toAccountResponse,
  type AccountDocument,
  type AccountResponse,
} from './account.types.js';

const DUPLICATE_KEY_ERROR = 11000;

function isDuplicateKeyError(error: unknown): error is MongoServerError {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as MongoServerError).code === DUPLICATE_KEY_ERROR
  );
}

export interface ListAccountsResult {
  items: AccountResponse[];
  pagination: PaginationMeta;
}

export class AccountService {
  constructor(private readonly repository: AccountRepository) {}

  async create(input: CreateAccountInput): Promise<AccountResponse> {
    // createdAt is set here and nowhere else; updatedAt is deliberately omitted
    // so a freshly created account has no updatedAt until it is modified.
    const document: NewAccountDocument = {
      ...input,
      createdAt: new Date(),
    };

    try {
      const created = await this.repository.insert(document);
      return toAccountResponse(created);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError('An account with this email already exists', [
          { field: 'email', message: 'Email is already in use' },
        ]);
      }
      throw error;
    }
  }

  async getById(id: string): Promise<AccountResponse> {
    const account = await this.repository.findById(new ObjectId(id));
    if (!account) {
      throw new NotFoundError(`Account ${id} not found`);
    }
    return toAccountResponse(account);
  }

  async list(query: ListAccountsQuery): Promise<ListAccountsResult> {
    const filter = buildFilter(query);
    const sort = buildSort(query.sort);
    const skip = (query.page - 1) * query.limit;

    const { items, total } = await this.repository.list({
      filter,
      sort,
      skip,
      limit: query.limit,
    });

    return {
      items: items.map(toAccountResponse),
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async update(id: string, input: UpdateAccountInput): Promise<AccountResponse> {
    try {
      const updated = await this.repository.update(new ObjectId(id), input);
      if (!updated) {
        throw new NotFoundError(`Account ${id} not found`);
      }
      return toAccountResponse(updated);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError('An account with this email already exists', [
          { field: 'email', message: 'Email is already in use' },
        ]);
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.repository.delete(new ObjectId(id));
    if (!deleted) {
      throw new NotFoundError(`Account ${id} not found`);
    }
  }
}

export function buildFilter(query: ListAccountsQuery): Filter<AccountDocument> {
  const filter: Filter<AccountDocument> = {};

  if (query.status) {
    filter.status = query.status;
  }

  if (query.search) {
    const term = escapeRegExp(query.search);
    filter.$or = [
      { name: { $regex: term, $options: 'i' } },
      { email: { $regex: term, $options: 'i' } },
    ];
  }

  return filter;
}

export function buildSort(sort: ListAccountsQuery['sort']): Sort {
  const descending = sort.startsWith('-');
  const field = descending ? sort.slice(1) : sort;
  return { [field]: descending ? -1 : 1 };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
