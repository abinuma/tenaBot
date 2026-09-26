import { app } from './app.js';
import config from './config/index.js';
import { createLogger } from './config/logger.js';

const log = createLogger('server');

const server = app.listen(config.port, () => {
  log.info(
    { port: config.port, nodeEnv: config.nodeEnv },
    `API listening on http://localhost:${config.port}`
  );
});

function shutdown(signal) {
  log.info({ signal }, 'Received shutdown signal');
  server.close(() => {
    log.info('HTTP server closed cleanly');
    process.exit(0);
  });

  setTimeout(() => {
    log.error('Graceful shutdown timed out; forcing exit');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default server;
