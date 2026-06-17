import { ObjectId } from 'mongodb';
import { describe, expect, it, vi } from 'vitest';
import {
  AccountService,
  buildFilter,
  buildSort,
} from '../src/accounts/account.service.js';
import type {
  AccountRepository,
  NewAccountDocument,
} from '../src/accounts/account.repository.js';
import type { AccountDocument } from '../src/accounts/account.types.js';
import { NotFoundError } from '../src/shared/errors.js';

// These are pure functions and a thin service, so they are unit-tested in
// isolation with a fake repository — no database required.

function fakeRepository(overrides: Partial<AccountRepository>): AccountRepository {
  return overrides as AccountRepository;
}

const validInput = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '+15551234567',
  status: 'active' as const,
};

describe('buildFilter', () => {
  it('returns an empty filter when no query options are set', () => {
    expect(buildFilter({ page: 1, limit: 20, sort: '-createdAt' })).toEqual({});
  });

  it('filters by status', () => {
    const filter = buildFilter({
      page: 1,
      limit: 20,
      sort: '-createdAt',
      status: 'suspended',
    });
    expect(filter).toEqual({ status: 'suspended' });
  });

  it('builds a case-insensitive name/email search and escapes regex characters', () => {
    const filter = buildFilter({
      page: 1,
      limit: 20,
      sort: '-createdAt',
      search: 'a.b+c',
    });
    expect(filter.$or).toEqual([
      { name: { $regex: 'a\\.b\\+c', $options: 'i' } },
      { email: { $regex: 'a\\.b\\+c', $options: 'i' } },
    ]);
  });
});

describe('buildSort', () => {
  it('maps a leading minus to a descending sort', () => {
    expect(buildSort('-createdAt')).toEqual({ createdAt: -1 });
  });

  it('maps a bare field to an ascending sort', () => {
    expect(buildSort('name')).toEqual({ name: 1 });
  });
});

describe('AccountService.create', () => {
  it('sets createdAt and never sets updatedAt', async () => {
    let captured: NewAccountDocument | undefined;
    const repository = fakeRepository({
      insert: vi.fn(async (doc: NewAccountDocument) => {
        captured = doc;
        return { _id: new ObjectId(), ...doc };
      }),
    });

    await new AccountService(repository).create(validInput);

    expect(captured?.createdAt).toBeInstanceOf(Date);
    expect(captured).not.toHaveProperty('updatedAt');
  });
});

describe('AccountService not-found handling', () => {
  it('throws NotFoundError when getById finds nothing', async () => {
    const repository = fakeRepository({ findById: vi.fn(async () => null) });
    await expect(
      new AccountService(repository).getById(new ObjectId().toString()),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws NotFoundError when update matches nothing', async () => {
    const repository = fakeRepository({
      update: vi.fn(async (): Promise<AccountDocument | null> => null),
    });
    await expect(
      new AccountService(repository).update(new ObjectId().toString(), {
        status: 'inactive',
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws NotFoundError when delete removes nothing', async () => {
    const repository = fakeRepository({ delete: vi.fn(async () => false) });
    await expect(
      new AccountService(repository).delete(new ObjectId().toString()),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
