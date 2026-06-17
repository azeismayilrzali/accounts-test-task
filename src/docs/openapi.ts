import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import {
  createAccountSchema,
  idParamSchema,
  listAccountsQuerySchema,
  updateAccountSchema,
} from '../accounts/account.schema.js';
import { ACCOUNT_STATUSES } from '../accounts/account.types.js';

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

// The public representation of an account. Kept in sync with `toAccountResponse`.
const accountSchema = registry.register(
  'Account',
  z
    .object({
      id: z.string(),
      name: z.string(),
      email: z.string().email(),
      phone: z.string(),
      status: z.enum(ACCOUNT_STATUSES),
      createdAt: z.string().datetime(),
      updatedAt: z.string().datetime().optional(),
    })
    .openapi('Account'),
);

const errorSchema = registry.register(
  'Error',
  z
    .object({
      error: z.object({
        code: z.string(),
        message: z.string(),
        details: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
        requestId: z.string().optional(),
      }),
    })
    .openapi('Error'),
);

const paginationSchema = z.object({
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  totalPages: z.number(),
});

const jsonContent = <T extends z.ZodTypeAny>(schema: T) => ({
  content: { 'application/json': { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent(errorSchema),
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/accounts',
  summary: 'Create an account',
  tags: ['Accounts'],
  request: { body: jsonContent(createAccountSchema) },
  responses: {
    201: { description: 'Account created', ...jsonContent(accountSchema) },
    400: errorResponse('Validation error'),
    409: errorResponse('Email already in use'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/accounts',
  summary: 'List accounts',
  tags: ['Accounts'],
  request: { query: listAccountsQuerySchema },
  responses: {
    200: {
      description: 'A page of accounts',
      ...jsonContent(
        z.object({
          data: z.array(accountSchema),
          meta: z.object({ pagination: paginationSchema }),
        }),
      ),
    },
    400: errorResponse('Invalid query parameters'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/accounts/{id}',
  summary: 'Get an account by id',
  tags: ['Accounts'],
  request: { params: idParamSchema },
  responses: {
    200: { description: 'The account', ...jsonContent(accountSchema) },
    400: errorResponse('Malformed id'),
    404: errorResponse('Account not found'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/accounts/{id}',
  summary: 'Update an account',
  tags: ['Accounts'],
  request: {
    params: idParamSchema,
    body: jsonContent(updateAccountSchema),
  },
  responses: {
    200: { description: 'The updated account', ...jsonContent(accountSchema) },
    400: errorResponse('Validation error'),
    404: errorResponse('Account not found'),
    409: errorResponse('Email already in use'),
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/accounts/{id}',
  summary: 'Delete an account',
  tags: ['Accounts'],
  request: { params: idParamSchema },
  responses: {
    204: { description: 'Account deleted' },
    400: errorResponse('Malformed id'),
    404: errorResponse('Account not found'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/health',
  summary: 'Liveness and database connectivity check',
  tags: ['System'],
  responses: {
    200: {
      description: 'Service is healthy',
      ...jsonContent(
        z.object({
          data: z.object({ status: z.literal('ok'), db: z.string() }),
        }),
      ),
    },
  },
});

export function buildOpenApiDocument() {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: '3.0.3',
    info: {
      title: 'Accounts API',
      version: '1.0.0',
      description:
        'CRUD API for managing accounts, built with Express and the native MongoDB driver.',
    },
    servers: [{ url: '/' }],
  });
}
