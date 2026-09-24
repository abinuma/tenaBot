import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import config from '../config/index.js';
import logger from '../config/logger.js';

const IGNORED_PATHS = new Set(['/health', '/ready']);

function requestLogLevel(req, res, err) {
  if (err) return 'error';
  if (res.statusCode >= 500) return 'error';
  if (res.statusCode >= 400) return 'warn';
  if (config.isProduction) return config.logLevel;
  if (config.isDevelopment) return 'debug';
  return 'silent';
}

export const requestLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const id = randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  customLogLevel: requestLogLevel,
  autoLogging: {
    ignore: req => IGNORED_PATHS.has(req.url),
  },
  customProps: req => ({ requestId: req.id }),
});

export default requestLogger;
