import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApiDocument } from './openapi.js';

/**
 * Serves the generated OpenAPI document as JSON and an interactive Swagger UI.
 * The document is built once at startup from the same Zod schemas used for
 * request validation, so the docs cannot drift from the implementation.
 */
export function createDocsRouter(): Router {
  const document = buildOpenApiDocument();
  const router = Router();

  router.get('/openapi.json', (_req, res) => {
    res.json(document);
  });

  router.use(
    '/docs',
    swaggerUi.serve,
    swaggerUi.setup(document, { customSiteTitle: 'Accounts API' }),
  );

  return router;
}
