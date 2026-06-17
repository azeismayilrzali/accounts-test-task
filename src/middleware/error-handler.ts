import type { ErrorRequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { failure } from '../shared/api-response.js';
import { AppError, type ErrorDetail } from '../shared/errors.js';
import { HttpStatus } from '../shared/http-status.js';
import { logger } from '../shared/logger.js';

const MONGO_DUPLICATE_KEY = 11000;

/**
 * Central error translation. Known failures map to a stable JSON shape; anything
 * unexpected is logged in full and returned as a generic 500 so internals never
 * leak to clients. Must keep four parameters to register as Express error middleware.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const details: ErrorDetail[] = err.issues.map((issue) => ({
      field: issue.path.join('.') || '(root)',
      message: issue.message,
    }));
    sendError(
      res,
      HttpStatus.BAD_REQUEST,
      'VALIDATION_ERROR',
      'Validation failed',
      details,
    );
    return;
  }

  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (isMongoDuplicateKey(err)) {
    sendError(
      res,
      HttpStatus.CONFLICT,
      'CONFLICT',
      'A resource with these details already exists',
    );
    return;
  }

  // Errors raised by express.json() (malformed JSON, body too large) carry an
  // http-errors style status — translate them into clean 4xx responses.
  const bodyError = asBodyParserError(err);
  if (bodyError) {
    sendError(res, bodyError.status, bodyError.code, bodyError.message);
    return;
  }

  logger.error({ err }, 'Unhandled error');
  sendError(
    res,
    HttpStatus.INTERNAL_SERVER_ERROR,
    'INTERNAL_ERROR',
    'An unexpected error occurred',
  );
};

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: ErrorDetail[],
): void {
  const body = failure(code, message, details);
  const requestId = res.getHeader('X-Request-Id');
  if (typeof requestId === 'string') {
    body.error.requestId = requestId;
  }
  res.status(status).json(body);
}

function isMongoDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: number }).code === MONGO_DUPLICATE_KEY
  );
}

interface BodyParserResponse {
  status: number;
  code: string;
  message: string;
}

function asBodyParserError(error: unknown): BodyParserResponse | null {
  if (typeof error !== 'object' || error === null || !('type' in error)) {
    return null;
  }

  const { type, statusCode } = error as { type?: string; statusCode?: number };
  if (typeof type !== 'string' || !type.startsWith('entity.')) {
    return null;
  }

  if (statusCode === HttpStatus.PAYLOAD_TOO_LARGE) {
    return {
      status: HttpStatus.PAYLOAD_TOO_LARGE,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request body is too large',
    };
  }

  return {
    status: HttpStatus.BAD_REQUEST,
    code: 'INVALID_JSON',
    message: 'Request body is not valid JSON',
  };
}
