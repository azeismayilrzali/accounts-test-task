import { Db, MongoClient } from 'mongodb';

let client: MongoClient | undefined;
let db: Db | undefined;

/**
 * Connects to MongoDB and caches the client/db for reuse across the app.
 * Safe to call once during startup; subsequent calls return the same handle.
 */
export async function connect(uri: string, dbName: string): Promise<Db> {
  if (db) {
    return db;
  }

  client = new MongoClient(uri);
  await client.connect();
  db = client.db(dbName);
  return db;
}

export function getDb(): Db {
  if (!db) {
    throw new Error('Database not initialised. Call connect() first.');
  }
  return db;
}

export async function close(): Promise<void> {
  await client?.close();
  client = undefined;
  db = undefined;
}
