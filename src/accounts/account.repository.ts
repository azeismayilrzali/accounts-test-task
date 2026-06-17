import type { Collection, Db, Filter, Sort } from 'mongodb';
import { ObjectId } from 'mongodb';
import { ACCOUNTS_COLLECTION, type AccountDocument } from './account.types.js';

export interface ListParams {
  filter: Filter<AccountDocument>;
  sort: Sort;
  skip: number;
  limit: number;
}

export interface ListResult {
  items: AccountDocument[];
  total: number;
}

/** New account document prior to insertion (the database assigns `_id`). */
export type NewAccountDocument = Omit<AccountDocument, '_id'>;

/** Fields that may be written on update — never `_id`, `createdAt` or `updatedAt`. */
export type AccountUpdate = Partial<NewAccountDocument>;

/**
 * Thin data-access layer over the native MongoDB driver. All knowledge of the
 * driver and the accounts collection lives here; callers work with documents.
 */
export class AccountRepository {
  private readonly collection: Collection<AccountDocument>;

  constructor(db: Db) {
    this.collection = db.collection<AccountDocument>(ACCOUNTS_COLLECTION);
  }

  async insert(document: NewAccountDocument): Promise<AccountDocument> {
    const stored: AccountDocument = { _id: new ObjectId(), ...document };
    await this.collection.insertOne(stored);
    return stored;
  }

  async findById(id: ObjectId): Promise<AccountDocument | null> {
    return this.collection.findOne({ _id: id });
  }

  async list({ filter, sort, skip, limit }: ListParams): Promise<ListResult> {
    const [items, total] = await Promise.all([
      this.collection.find(filter).sort(sort).skip(skip).limit(limit).toArray(),
      this.collection.countDocuments(filter),
    ]);
    return { items, total };
  }

  /**
   * Applies a partial update and lets the MongoDB server stamp `updatedAt` via
   * `$currentDate`. `createdAt` is intentionally never part of the update, so it
   * is preserved untouched.
   */
  async update(id: ObjectId, fields: AccountUpdate): Promise<AccountDocument | null> {
    return this.collection.findOneAndUpdate(
      { _id: id },
      { $set: fields, $currentDate: { updatedAt: true } },
      { returnDocument: 'after' },
    );
  }

  async delete(id: ObjectId): Promise<boolean> {
    const result = await this.collection.deleteOne({ _id: id });
    return result.deletedCount === 1;
  }
}
