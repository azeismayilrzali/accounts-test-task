import type { Db } from 'mongodb';
import { ACCOUNTS_COLLECTION } from '../accounts/account.types.js';

/**
 * Creates the indexes the application relies on. Index creation is idempotent,
 * so this can run on every startup.
 *
 * - `uniq_email` enforces email uniqueness and backs the 409 Conflict response.
 * - `created_at` supports the default `-createdAt` sort on the list endpoint.
 * - `status_created_at` supports listing filtered by status and sorted by
 *   recency in a single index scan.
 */
export async function ensureIndexes(db: Db): Promise<void> {
  await db.collection(ACCOUNTS_COLLECTION).createIndexes([
    { key: { email: 1 }, unique: true, name: 'uniq_email' },
    { key: { createdAt: -1 }, name: 'created_at' },
    { key: { status: 1, createdAt: -1 }, name: 'status_created_at' },
  ]);
}
