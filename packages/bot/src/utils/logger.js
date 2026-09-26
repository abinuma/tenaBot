import pino from 'pino';
import config from '../config.js';

const logger = pino({
  level: config.logLevel,
  base: {
    service: 'tenalink-bot',
    environment: process.env.NODE_ENV || 'development',
  },
  redact: {
    paths: [
      'token',
      '*.token',
      'telegramBotToken',
      '*.telegramBotToken',
      'botApiKey',
      '*.botApiKey',
      'authorization',
      '*.authorization',
      'headers.x-api-key',
      '*.headers.x-api-key',
    ],
    censor: '[REDACTED]',
  },
});

export function createLogger(moduleName) {
  return logger.child({ module: moduleName });
}

export default logger;
