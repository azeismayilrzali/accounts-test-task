import { AccountRepository } from '../src/accounts/account.repository.js';
import { env } from '../src/config/env.js';
import { close, connect } from '../src/db/client.js';
import { ensureIndexes } from '../src/db/indexes.js';
import type { AccountStatus } from '../src/accounts/account.types.js';
import { logger } from '../src/shared/logger.js';

interface SampleAccount {
  name: string;
  email: string;
  phone: string;
  status: AccountStatus;
}

const sampleAccounts: SampleAccount[] = [
  {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '+15551230001',
    status: 'active',
  },
  {
    name: 'Grace Hopper',
    email: 'grace@example.com',
    phone: '+15551230002',
    status: 'active',
  },
  {
    name: 'Alan Turing',
    email: 'alan@example.com',
    phone: '+15551230003',
    status: 'inactive',
  },
  {
    name: 'Katherine Johnson',
    email: 'katherine@example.com',
    phone: '+15551230004',
    status: 'active',
  },
  {
    name: 'Dennis Ritchie',
    email: 'dennis@example.com',
    phone: '+15551230005',
    status: 'suspended',
  },
];

const DUPLICATE_KEY_ERROR = 11000;

async function seed(): Promise<void> {
  const db = await connect(env.MONGODB_URI, env.MONGODB_DB_NAME);
  await ensureIndexes(db);
  const repository = new AccountRepository(db);

  let inserted = 0;
  for (const account of sampleAccounts) {
    try {
      // Same create semantics as the API: set createdAt, leave updatedAt unset.
      await repository.insert({ ...account, createdAt: new Date() });
      inserted += 1;
    } catch (error) {
      if ((error as { code?: number }).code === DUPLICATE_KEY_ERROR) {
        continue; // Already seeded — safe to re-run.
      }
      throw error;
    }
  }

  logger.info(
    `Seed complete: ${inserted} inserted, ${sampleAccounts.length - inserted} skipped (already present)`,
  );
  await close();
}

seed().catch((error) => {
  logger.error({ err: error }, 'Seed failed');
  process.exit(1);
});
