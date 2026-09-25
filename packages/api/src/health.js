import { Router } from 'express';
import db from './config/database.js';
import config from './config/index.js';
import { createLogger } from './config/logger.js';

const log = createLogger('health');

const healthRouter = Router();

async function pingDatabase() {
  await db.$queryRaw`SELECT 1`;
}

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
