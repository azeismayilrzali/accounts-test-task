import { ObjectId } from 'mongodb';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from './helpers/test-app.js';

const ACCOUNTS_URL = '/api/v1/accounts';

const validAccount = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '+15551234567',
};

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.teardown();
});

beforeEach(async () => {
  await ctx.db.collection('accounts').deleteMany({});
});

async function createAccount(overrides: Record<string, unknown> = {}) {
  const response = await request(ctx.app)
    .post(ACCOUNTS_URL)
    .send({ ...validAccount, ...overrides });
  return response;
}

describe('POST /accounts', () => {
  it('creates an account with createdAt and no updatedAt', async () => {
    const response = await createAccount();

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      name: validAccount.name,
      email: validAccount.email,
      phone: validAccount.phone,
      status: 'active',
    });
    expect(response.body.data.id).toBeTypeOf('string');
    expect(response.body.data.createdAt).toBeTypeOf('string');
    expect(response.body.data).not.toHaveProperty('updatedAt');
  });

  it('normalises the email to lowercase', async () => {
    const response = await createAccount({ email: 'Ada@Example.COM' });
    expect(response.body.data.email).toBe('ada@example.com');
  });

  it('rejects an invalid payload with 400 and field details', async () => {
    const response = await createAccount({ email: 'not-an-email' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toContainEqual(
      expect.objectContaining({ field: 'email' }),
    );
  });

  it('rejects a duplicate email with 409', async () => {
    await createAccount();
    const response = await createAccount({ name: 'Someone Else' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });
});

describe('GET /accounts/:id', () => {
  it('returns an existing account', async () => {
    const created = await createAccount();
    const response = await request(ctx.app).get(
      `${ACCOUNTS_URL}/${created.body.data.id}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(created.body.data.id);
  });

  it('returns 404 for a valid but unknown id', async () => {
    const response = await request(ctx.app).get(
      `${ACCOUNTS_URL}/${new ObjectId().toString()}`,
    );
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for a malformed id', async () => {
    const response = await request(ctx.app).get(`${ACCOUNTS_URL}/not-an-id`);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /accounts', () => {
  it('lists accounts with pagination metadata', async () => {
    await createAccount({ email: 'a@example.com' });
    await createAccount({ email: 'b@example.com' });

    const response = await request(ctx.app)
      .get(ACCOUNTS_URL)
      .query({ page: 1, limit: 1 });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.meta.pagination).toMatchObject({
      total: 2,
      page: 1,
      limit: 1,
      totalPages: 2,
    });
  });

  it('filters by status', async () => {
    await createAccount({ email: 'active@example.com', status: 'active' });
    await createAccount({ email: 'suspended@example.com', status: 'suspended' });

    const response = await request(ctx.app)
      .get(ACCOUNTS_URL)
      .query({ status: 'suspended' });

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].status).toBe('suspended');
  });

  it('searches by name or email', async () => {
    await createAccount({ name: 'Grace Hopper', email: 'grace@example.com' });
    await createAccount({ name: 'Ada Lovelace', email: 'ada@example.com' });

    const response = await request(ctx.app).get(ACCOUNTS_URL).query({ search: 'grace' });

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].name).toBe('Grace Hopper');
  });
});

describe('PATCH /accounts/:id', () => {
  it('sets updatedAt and leaves createdAt unchanged', async () => {
    const created = await createAccount();
    const { id, createdAt } = created.body.data;

    const response = await request(ctx.app)
      .patch(`${ACCOUNTS_URL}/${id}`)
      .send({ status: 'inactive' });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('inactive');
    expect(response.body.data.createdAt).toBe(createdAt);
    expect(response.body.data).toHaveProperty('updatedAt');
    expect(new Date(response.body.data.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(createdAt).getTime(),
    );
  });

  it('applies a partial update without touching other fields', async () => {
    const created = await createAccount();
    const response = await request(ctx.app)
      .patch(`${ACCOUNTS_URL}/${created.body.data.id}`)
      .send({ name: 'Augusta Ada King' });

    expect(response.body.data.name).toBe('Augusta Ada King');
    expect(response.body.data.email).toBe(validAccount.email);
  });

  it('rejects an empty update with 400', async () => {
    const created = await createAccount();
    const response = await request(ctx.app)
      .patch(`${ACCOUNTS_URL}/${created.body.data.id}`)
      .send({});

    expect(response.status).toBe(400);
  });

  it('returns 404 when updating an unknown account', async () => {
    const response = await request(ctx.app)
      .patch(`${ACCOUNTS_URL}/${new ObjectId().toString()}`)
      .send({ status: 'inactive' });

    expect(response.status).toBe(404);
  });
});

describe('DELETE /accounts/:id', () => {
  it('deletes an account and then reports it as gone', async () => {
    const created = await createAccount();
    const { id } = created.body.data;

    const deleteResponse = await request(ctx.app).delete(`${ACCOUNTS_URL}/${id}`);
    expect(deleteResponse.status).toBe(204);

    const getResponse = await request(ctx.app).get(`${ACCOUNTS_URL}/${id}`);
    expect(getResponse.status).toBe(404);
  });

  it('returns 404 when deleting an unknown account', async () => {
    const response = await request(ctx.app).delete(
      `${ACCOUNTS_URL}/${new ObjectId().toString()}`,
    );
    expect(response.status).toBe(404);
  });
});

describe('GET /health', () => {
  it('reports a healthy status', async () => {
    const response = await request(ctx.app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ok');
  });
});
