import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './swagger.js';

/** Serves the OpenAPI document built from `docs/api/openapi.yaml`. */
export function setupSwagger(app) {
  app.get('/api-docs.json', (_req, res) => {
    res.json(swaggerSpec);
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}
