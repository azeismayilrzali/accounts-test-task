# Accounts API

A small REST API for managing an `accounts` collection, built with **Node.js,
Express, and the native MongoDB driver** (no ODM). It supports full CRUD with
validation, consistent error handling, and careful timestamp semantics.

## Tech stack

- **Node.js** (ES modules) + **TypeScript**
- **Express 5** — HTTP layer
- **MongoDB** via the official `mongodb` driver — no Mongoose
- **Zod** — request validation and environment parsing
- **OpenAPI** (`zod-to-openapi`) + **Swagger UI** — interactive docs at `/docs`
- **pino** — structured logging
- **Vitest** + **supertest** + **mongodb-memory-server** — integration tests
- **Docker** + GitHub Actions — containerised runtime and CI

## Features

- CRUD for accounts: create, read (by id), list, update, delete
- Pagination, status filtering, and name/email search on the list endpoint
- Unique email enforcement (backed by a MongoDB unique index)
- Strict, schema-based validation with helpful error details
- Consistent success/error response envelopes
- Timestamps handled exactly as specified (see [Timestamp handling](#timestamp-handling))
- Interactive API docs generated from the validation schemas (see [API documentation](#api-documentation))
- Graceful shutdown and a `/health` readiness endpoint
- Fully containerised: `docker compose up` runs the API and MongoDB together

## Project structure

```
src/
  config/env.ts             Environment loading + validation (fail fast)
  db/
    client.ts               MongoClient connection lifecycle
    indexes.ts              Index creation (unique email + query indexes)
  accounts/
    account.types.ts        Document/response shapes, status enum, serialiser
    account.schema.ts       Zod schemas (create, update, list query, id param)
    account.repository.ts   Data access — the only place that touches the driver
    account.service.ts      Business rules: timestamps, uniqueness, not-found
    account.controller.ts   Thin HTTP handlers
    account.routes.ts       Route wiring + dependency composition
  middleware/
    validate.ts             Generic Zod validation middleware
    error-handler.ts        Central error → JSON mapping
    not-found.ts            404 for unmatched routes
  shared/
    errors.ts               AppError hierarchy
    api-response.ts         Response envelope helpers
    http-status.ts          Status code constants
    logger.ts               pino logger
  docs/
    openapi.ts              OpenAPI document generated from the Zod schemas
    router.ts               Serves /docs (Swagger UI) and /openapi.json
  routes/index.ts           Mounts /health and /api/v1/accounts
  app.ts                    Builds the Express app (no listen)
  server.ts                 Bootstrap: connect → indexes → listen → shutdown
scripts/seed.ts             Inserts sample accounts (npm run seed)
tests/                      Vitest integration tests
```

The layering is deliberate: **routes → controller → service → repository**. The
controller only speaks HTTP, the service owns business rules, and the repository
is the single place that knows about MongoDB.

## Getting started

### Prerequisites

- Node.js 20+ (the repo pins 24 via `.nvmrc`; `nvm use` to match)
- A MongoDB instance (the bundled Docker Compose file provides one)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

The defaults point at `mongodb://localhost:27017`, which matches the Compose setup.

### 3. Run it

**Option A — everything in Docker** (API + MongoDB, one command):

```bash
docker compose up --build
```

**Option B — MongoDB in Docker, API on the host** (best for development):

```bash
docker compose up -d mongo     # just the database
npm run dev                    # API with auto-reload
```

Either way the server listens on `http://localhost:3000`. Verify it:

```bash
curl http://localhost:3000/health
```

For a production build without Docker: `npm run build && npm start`.

### 4. (Optional) Seed sample data

```bash
npm run seed
```

This inserts a handful of sample accounts and is safe to re-run (existing
emails are skipped).

## API documentation

Interactive Swagger UI is available at **`http://localhost:3000/docs`**, and the
raw OpenAPI 3 document at **`/openapi.json`**. The spec is generated at startup
from the same Zod schemas used for request validation, so it cannot drift from
the actual behaviour.

## Environment variables

| Variable          | Required | Default       | Description                             |
| ----------------- | -------- | ------------- | --------------------------------------- |
| `NODE_ENV`        | no       | `development` | `development` \| `test` \| `production` |
| `PORT`            | no       | `3000`        | HTTP port                               |
| `MONGODB_URI`     | yes      | —             | MongoDB connection string               |
| `MONGODB_DB_NAME` | yes      | —             | Database name                           |

Invalid or missing configuration causes the process to exit immediately with a
descriptive message.

## API reference

Base path: `/api/v1`. All responses are JSON.

### Account fields

| Field       | Type   | Notes                                                    |
| ----------- | ------ | -------------------------------------------------------- |
| `id`        | string | Generated by the database                                |
| `name`      | string | Required, 1–120 chars                                    |
| `email`     | string | Required, unique, stored lowercase                       |
| `phone`     | string | Required, 7–15 digits, optional leading `+`              |
| `status`    | string | `active` \| `inactive` \| `suspended` (default `active`) |
| `createdAt` | string | ISO timestamp, set on creation                           |
| `updatedAt` | string | ISO timestamp, present only after an update              |

### Endpoints

| Method   | Path                   | Description                 |
| -------- | ---------------------- | --------------------------- |
| `POST`   | `/api/v1/accounts`     | Create an account           |
| `GET`    | `/api/v1/accounts`     | List accounts (paginated)   |
| `GET`    | `/api/v1/accounts/:id` | Get an account by id        |
| `PATCH`  | `/api/v1/accounts/:id` | Update an account (partial) |
| `DELETE` | `/api/v1/accounts/:id` | Delete an account           |
| `GET`    | `/health`              | Liveness + database ping    |

### List query parameters

| Parameter | Default      | Description                                       |
| --------- | ------------ | ------------------------------------------------- |
| `page`    | `1`          | 1-based page number                               |
| `limit`   | `20`         | Page size (max 100)                               |
| `status`  | —            | Filter by status                                  |
| `search`  | —            | Case-insensitive match on `name` or `email`       |
| `sort`    | `-createdAt` | One of `createdAt`, `-createdAt`, `name`, `-name` |

### Examples

**Create**

```bash
curl -X POST http://localhost:3000/api/v1/accounts \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "phone": "+15551234567"
  }'
```

```json
{
  "data": {
    "id": "6630b3f2a1c2d3e4f5061728",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "phone": "+15551234567",
    "status": "active",
    "createdAt": "2026-06-16T12:00:00.000Z"
  }
}
```

Note the absence of `updatedAt` on a freshly created account.

**List**

```bash
curl 'http://localhost:3000/api/v1/accounts?page=1&limit=20&status=active'
```

```json
{
  "data": [{ "id": "6630b3f2a1c2d3e4f5061728", "name": "Ada Lovelace", "...": "..." }],
  "meta": {
    "pagination": { "total": 1, "page": 1, "limit": 20, "totalPages": 1 }
  }
}
```

**Update** (partial)

```bash
curl -X PATCH http://localhost:3000/api/v1/accounts/6630b3f2a1c2d3e4f5061728 \
  -H 'Content-Type: application/json' \
  -d '{ "status": "inactive" }'
```

```json
{
  "data": {
    "id": "6630b3f2a1c2d3e4f5061728",
    "status": "inactive",
    "createdAt": "2026-06-16T12:00:00.000Z",
    "updatedAt": "2026-06-16T12:05:00.000Z",
    "...": "..."
  }
}
```

`createdAt` is unchanged; `updatedAt` now appears.

**Delete**

```bash
curl -i -X DELETE http://localhost:3000/api/v1/accounts/6630b3f2a1c2d3e4f5061728
# HTTP/1.1 204 No Content
```

A ready-to-run [`api.http`](./api.http) file covers every endpoint for use with
the VS Code REST Client or JetBrains HTTP Client.

## Timestamp handling

This is treated as a first-class requirement:

- **On create**, the service writes `createdAt: new Date()` and does **not** set
  `updatedAt`. The create schema has no timestamp fields, so a client cannot
  inject or spoof them.
- **On update**, the repository uses
  `findOneAndUpdate(filter, { $set: <changes>, $currentDate: { updatedAt: true } })`.
  Because `createdAt` is never part of `$set`, it is preserved untouched, and
  `$currentDate` lets the **MongoDB server** stamp `updatedAt` — avoiding any
  reliance on the application clock.

The behaviour is locked in by tests (`tests/accounts.e2e.test.ts`).

## Error format

Errors share one envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [{ "field": "email", "message": "A valid email is required" }],
    "requestId": "0f9d8c7b-..."
  }
}
```

| Status | Code                | When                                         |
| ------ | ------------------- | -------------------------------------------- |
| 400    | `VALIDATION_ERROR`  | Invalid body, query, or malformed id         |
| 400    | `INVALID_JSON`      | Request body is not valid JSON               |
| 404    | `NOT_FOUND`         | Account or route does not exist              |
| 409    | `CONFLICT`          | Email already in use                         |
| 413    | `PAYLOAD_TOO_LARGE` | Request body exceeds the size limit          |
| 500    | `INTERNAL_ERROR`    | Unexpected failure (details are logged only) |

Every request is assigned a correlation id (reused from an inbound
`X-Request-Id` header or generated). It is returned on the `X-Request-Id`
response header, attached to every log line, and echoed in the `requestId`
field of error responses to make tracing a failure across logs trivial.

## Testing

```bash
npm test
```

Integration tests run against an in-memory MongoDB (`mongodb-memory-server`), so
no external database is required. They cover the full CRUD surface, validation,
duplicate handling, pagination/search, the timestamp guarantees, and the served
OpenAPI document. The same checks (typecheck, lint, format, tests, build) run in
CI on every push via GitHub Actions (`.github/workflows/ci.yml`).

A **husky** pre-commit hook runs **lint-staged**, which auto-formats and lints
only the staged files, so what lands in a commit is always clean. The hook is
installed automatically on `npm install` (via the `prepare` script).

## npm scripts

| Script                 | Description                        |
| ---------------------- | ---------------------------------- |
| `npm run dev`          | Run with auto-reload (`tsx watch`) |
| `npm run build`        | Compile TypeScript to `dist/`      |
| `npm start`            | Run the compiled server            |
| `npm run seed`         | Insert sample accounts             |
| `npm test`             | Run the test suite                 |
| `npm run typecheck`    | Type-check the whole project       |
| `npm run lint`         | Lint with ESLint                   |
| `npm run format`       | Format with Prettier               |
| `npm run format:check` | Verify formatting (used in CI)     |

## Design decisions

- **Native driver, no Mongoose** — as required. Validation lives in the
  application layer (Zod) and data integrity in the database layer (a unique
  index), which keeps the data access thin and explicit.
- **PATCH for updates** — updates are partial by nature, so PATCH is the correct
  verb and keeps the timestamp rule simple.
- **`$currentDate` for `updatedAt`** — server-side timestamps are immune to
  client clock skew and express the requirement in a single atomic operation.
- **Indexes matched to access patterns** — beyond the unique `email` index, the
  list endpoint's default sort and status filter are backed by `createdAt` and a
  compound `status + createdAt` index (`src/db/indexes.ts`), so common queries
  stay index-covered as the collection grows.
- **Layered structure** — separating controller/service/repository keeps each
  unit small and testable, and isolates MongoDB behind one boundary.
- **App/server split** — `app.ts` builds the application without listening, so
  tests drive it in-process via supertest while `server.ts` owns process
  concerns (connection, signals, graceful shutdown).
- **Docs from a single source** — the OpenAPI spec is generated from the Zod
  validation schemas rather than hand-written, so documentation and validation
  can never disagree.
