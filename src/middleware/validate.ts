import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';

type Source = 'body' | 'params' | 'query';

/**
 * Validates a request part against a Zod schema and stashes the parsed result on
 * `res.locals[source]`. We avoid reassigning `req.query` because it is read-only
 * in Express 5; handlers read the coerced, defaulted data from `res.locals`.
 */
export function validate(schema: ZodTypeAny, source: Source): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      next(result.error);
      return;
    }
    res.locals[source] = result.data;
    next();
  };
}
