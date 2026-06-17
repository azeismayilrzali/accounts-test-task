import type { ObjectId } from 'mongodb';

export const ACCOUNTS_COLLECTION = 'accounts';

export const ACCOUNT_STATUSES = ['active', 'inactive', 'suspended'] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** Shape of an account document as stored in MongoDB. */
export interface AccountDocument {
  _id: ObjectId;
  name: string;
  email: string;
  phone: string;
  status: AccountStatus;
  createdAt: Date;
  updatedAt?: Date;
}

/** Account as exposed over the API: `_id` becomes `id`, dates become ISO strings. */
export interface AccountResponse {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: AccountStatus;
  createdAt: string;
  updatedAt?: string;
}

export function toAccountResponse(doc: AccountDocument): AccountResponse {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    status: doc.status,
    createdAt: doc.createdAt.toISOString(),
    ...(doc.updatedAt ? { updatedAt: doc.updatedAt.toISOString() } : {}),
  };
}
