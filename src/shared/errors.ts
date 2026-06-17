import { HttpStatus, type HttpStatusCode } from './http-status.js';

export interface ErrorDetail {
  field: string;
  message: string;
}

/**
 * Base class for errors that map to a known HTTP response. Anything that is not
 * an AppError is treated as an unexpected failure and surfaced as a 500.
 */
export class AppError extends Error {
  readonly statusCode: HttpStatusCode;
  readonly code: string;
  readonly details?: ErrorDetail[];

  constructor(
    message: string,
    statusCode: HttpStatusCode,
    code: string,
    details?: ErrorDetail[],
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, HttpStatus.NOT_FOUND, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: ErrorDetail[]) {
    super(message, HttpStatus.CONFLICT, 'CONFLICT', details);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: ErrorDetail[]) {
    super(message, HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', details);
  }
}
