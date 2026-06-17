import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from './helpers/test-app.js';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.teardown();
});

describe('API documentation', () => {
  it('serves a valid OpenAPI document', async () => {
    const response = await request(ctx.app).get('/openapi.json');

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe('3.0.3');
    expect(response.body.paths).toHaveProperty('/api/v1/accounts');
    expect(response.body.paths['/api/v1/accounts/{id}']).toHaveProperty('patch');
  });

  it('serves the Swagger UI', async () => {
    const response = await request(ctx.app).get('/docs/').redirects(1);
    expect(response.status).toBe(200);
    expect(response.text).toContain('swagger-ui');
  });
});
