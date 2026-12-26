import compression from 'compression';
import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { correlationIdMiddleware } from './middleware/correlationId.middleware';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.middleware';
import { standardHeadersMiddleware } from './middleware/headers.middleware';
import { httpLoggerMiddleware } from './middleware/httpLogger.middleware';
import { metricsMiddleware } from './middleware/metrics.middleware';
import { apiRateLimiter } from './middleware/rateLimiter.middleware';
import { healthRoutes } from './routes/health.routes';
import { apiV1Routes } from './routes/index';
import { metricsRoutes } from './routes/metrics.routes';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);

  // Core tracing, security & standard headers
  app.use(correlationIdMiddleware);
  app.use(helmet());
  app.use(standardHeadersMiddleware);

  const corsOrigins =
    env.CORS_ORIGINS === '*'
      ? true
      : env.CORS_ORIGINS.split(',').map((origin) => origin.trim());
  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
      exposedHeaders: ['X-Correlation-ID', 'X-Request-ID', 'X-Idempotency-Replayed'],
    }),
  );

  // Observability
  app.use(metricsMiddleware);
  app.use(httpLoggerMiddleware);

  // Compression & body parsers
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // System endpoints (excluded from API rate limiter)
  app.use('/health', healthRoutes);
  app.use('/metrics', metricsRoutes);

  // Versioned API routes
  app.use(env.API_PREFIX, apiRateLimiter, apiV1Routes);

  // 404 & centralized error handler
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
