import { Router } from 'express';
import db from './config/database.js';
import config from './config/index.js';
import { createLogger } from './config/logger.js';

const log = createLogger('health');

const healthRouter = Router();

async function pingDatabase() {
  await db.$queryRaw`SELECT 1`;
}

/**
 * @openapi
 * /health:
 *   get:
 *     tags: [Health]
 *     summary: Liveness and database check
 *     description: >
 *       Probes the database with `SELECT 1`. Responds without the standard
 *       `{ success, data }` envelope.
 *     security: []
 *     responses:
 *       200:
 *         description: The process is running and the database is reachable.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthStatus'
 *       503:
 *         description: The database is unavailable or the connection failed.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorBody'
 */
healthRouter.get('/health', async (req, res, next) => {
  try {
    await pingDatabase();
    res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
      database: 'connected',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /ready:
 *   get:
 *     tags: [Health]
 *     summary: Readiness check
 *     description: >
 *       Verifies that the required database configuration is present. Responds
 *       without the standard `{ success, data }` envelope.
 *     security: []
 *     responses:
 *       200:
 *         description: The service is configured and ready to accept traffic.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ReadyStatus'
 *       500:
 *         $ref: '#/components/responses/InternalError'
 */
healthRouter.get('/ready', (req, res, next) => {
  try {
    if (!config.databaseUrl) {
      throw new Error('Database configuration is missing');
    }
    res.status(200).json({ status: 'ready' });
  } catch (err) {
    next(err);
  }
});

export const readyEndpoint = '/ready';
export default healthRouter;
