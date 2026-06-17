import type { Express } from 'express';
import type { Db } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';

export interface TestContext {
  app: Express;
  db: Db;
  teardown: () => Promise<void>;
}

const DB_NAME = 'accounts_test';

/**
 * Boots an ephemeral in-memory MongoDB and wires up the real application
 * against it. Environment variables are set before the app modules are imported
 * so that config validation passes with the generated connection string.
 */
export async function createTestContext(): Promise<TestContext> {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = uri;
  process.env.MONGODB_DB_NAME = DB_NAME;

  const { connect, close } = await import('../../src/db/client.js');
  const { ensureIndexes } = await import('../../src/db/indexes.js');
  const { createApp } = await import('../../src/app.js');

  const db = await connect(uri, DB_NAME);
  await ensureIndexes(db);
  const app = createApp(db);

  return {
    app,
    db,
    teardown: async () => {
      await close();
      await mongod.stop();
    },
  };
}
