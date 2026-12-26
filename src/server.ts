import http from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { closeDatabase } from './database/connection';
import { kafkaService, registerDefaultKafkaHandlers } from './infrastructure/kafka';
import { redisService } from './infrastructure/redis';
import { jobScheduler, registerDefaultJobs } from './jobs/scheduler';
import { logger } from './utils/logger';

async function bootstrap(): Promise<void> {
  const app = createApp();
  const server = http.createServer(app);

  // Connect infrastructure services
  await redisService.connect();
  registerDefaultKafkaHandlers();
  await kafkaService.connect();

  // Register and start scheduled jobs
  registerDefaultJobs();
  jobScheduler.startAll();

  server.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        env: env.NODE_ENV,
        apiPrefix: env.API_PREFIX,
      },
      `${env.APP_NAME} is listening on port ${env.PORT}`,
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown initiated');

    server.close(async (err) => {
      if (err) {
        logger.error({ err }, 'Error closing HTTP server');
      }

      try {
        jobScheduler.stopAll();
        await Promise.allSettled([
          kafkaService.disconnect(),
          redisService.disconnect(),
          closeDatabase(),
        ]);
        logger.info('Graceful shutdown completed');
        process.exit(0);
      } catch (shutdownErr) {
        logger.error({ err: shutdownErr }, 'Error during shutdown');
        process.exit(1);
      }
    });

    // Force exit if shutdown hangs
    setTimeout(() => {
      logger.error('Forced shutdown due to timeout');
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.fatal({ err: reason }, 'Unhandled Promise Rejection');
  });

  process.on('uncaughtException', (error) => {
    logger.fatal({ err: error }, 'Uncaught Exception');
    void shutdown('uncaughtException');
  });
}

bootstrap().catch((error) => {
  logger.fatal({ err: error }, 'Failed to start application');
  process.exit(1);
});
