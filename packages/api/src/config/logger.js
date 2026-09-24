import pino from 'pino';
import config from './index.js';

const transport = config.isDevelopment
  ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } }
  : undefined;

const logger = pino({
  level: config.logLevel,
  base: { service: 'tenalink-api', env: config.nodeEnv },
  transport,
  redact: {
    censor: '[REDACTED]',
    paths: [
      'password',
      '*.password',
      'passwordHash',
      '*.passwordHash',
      'token',
      '*.token',
      'refreshToken',
      '*.refreshToken',
      'authorization',
      'req.headers.authorization',
      'x-api-key',
      'req.headers.x-api-key',
      'req.headers.cookie',
    ],
  },
});

export function createLogger(moduleName) {
  return logger.child({ module: moduleName });
}

export default logger;
