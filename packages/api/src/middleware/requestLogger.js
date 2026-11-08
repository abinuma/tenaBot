import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import config from '../config/index.js';
import logger from '../config/logger.js';

const IGNORED_PATHS = new Set(['/health', '/ready']);

function requestPath(req) {
  if (typeof req.path === 'string') return req.path;
  return (req.url ?? '').split('?')[0];
}

function requestLogLevel(req, res, err) {
  if (config.nodeEnv === 'test') return 'silent';
  if (err) return 'error';
  if (res.statusCode >= 500) return 'error';
  if (config.isDevelopment) return 'silent';
  if (res.statusCode >= 400) return 'warn';
  return 'info';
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
    ignore: req => IGNORED_PATHS.has(requestPath(req)),
  },
  customProps: req => ({ requestId: req.id }),
});

export default requestLogger;
