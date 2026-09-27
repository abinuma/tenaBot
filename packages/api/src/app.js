import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import config from './config/index.js';
import requestLogger from './middleware/requestLogger.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import healthRouter from './health.js';
import apiRouter from './routes.js';
import { setupSwagger } from './config/swaggerMiddleware.js';

export const app = express();
app.locals.config = config;

app.disable('x-powered-by');

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: config.corsOrigin,
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(requestLogger);

setupSwagger(app);

app.use(healthRouter); // GET /health, GET /ready
app.use('/api/v1', apiRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
