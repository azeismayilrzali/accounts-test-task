import type { ErrorDetail } from './errors.js';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SuccessBody<T> {
  data: T;
  meta?: { pagination: PaginationMeta };
}

export interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
    requestId?: string;
  };
}

export function success<T>(data: T, meta?: SuccessBody<T>['meta']): SuccessBody<T> {
  return meta ? { data, meta } : { data };
}

export function failure(
  code: string,
  message: string,
  details?: ErrorDetail[],
): ErrorBody {
  return { error: { code, message, ...(details ? { details } : {}) } };
}
