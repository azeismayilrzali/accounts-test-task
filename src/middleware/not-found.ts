import type { RequestHandler } from 'express';
import { failure } from '../shared/api-response.js';
import { HttpStatus } from '../shared/http-status.js';

export const notFound: RequestHandler = (req, res) => {
  const body = failure('NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`);
  const requestId = res.getHeader('X-Request-Id');
  if (typeof requestId === 'string') {
    body.error.requestId = requestId;
  }
  res.status(HttpStatus.NOT_FOUND).json(body);
};
