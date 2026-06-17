import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from './helpers/test-app.js';

const ACCOUNTS_URL = '/api/v1/accounts';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.teardown();
});

describe('request body handling', () => {
  it('returns 400 for malformed JSON instead of 500', async () => {
    const response = await request(ctx.app)
      .post(ACCOUNTS_URL)
      .set('Content-Type', 'application/json')
      .send('{ "name": "Ada", ');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });

  it('returns 413 when the body exceeds the size limit', async () => {
    const response = await request(ctx.app)
      .post(ACCOUNTS_URL)
      .set('Content-Type', 'application/json')
      .send({
        name: 'x'.repeat(200_000),
        email: 'big@example.com',
        phone: '+15551234567',
      });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('returns 404 with a clear message for unknown routes', async () => {
    const response = await request(ctx.app).get('/api/v1/unknown');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});

describe('request correlation', () => {
  it('echoes a generated X-Request-Id and includes it in error responses', async () => {
    const response = await request(ctx.app).get('/api/v1/accounts/not-an-id');

    const header = response.headers['x-request-id'];
    expect(header).toBeTruthy();
    expect(response.body.error.requestId).toBe(header);
  });

  it('propagates an inbound X-Request-Id', async () => {
    const response = await request(ctx.app)
      .get('/health')
      .set('X-Request-Id', 'trace-123');

    expect(response.headers['x-request-id']).toBe('trace-123');
  });
});
