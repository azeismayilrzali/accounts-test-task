import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { ACCOUNT_STATUSES } from './account.types.js';

// Permissive E.164-ish check: optional leading +, then 7-15 digits. Kept loose
// on purpose — phone formats vary by region and over-strict rules cause friction.
const phoneRegex = /^\+?[0-9]{7,15}$/;

export const createAccountSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email: z.string().trim().toLowerCase().email('A valid email is required'),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, 'Phone must be 7-15 digits, optionally prefixed with "+"'),
  status: z.enum(ACCOUNT_STATUSES).default('active'),
});

export const updateAccountSchema = createAccountSchema
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided',
  });

export const idParamSchema = z.object({
  id: z.string().refine((value) => ObjectId.isValid(value), {
    message: 'Invalid account id',
  }),
});

export const listAccountsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(ACCOUNT_STATUSES).optional(),
  search: z.string().trim().min(1).optional(),
  sort: z.enum(['createdAt', '-createdAt', 'name', '-name']).default('-createdAt'),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type ListAccountsQuery = z.infer<typeof listAccountsQuerySchema>;
