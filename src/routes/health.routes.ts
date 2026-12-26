import { Request, Response, Router } from 'express';
import { env } from '../config/env';
import { checkDatabaseHealth } from '../database/connection';
import { kafkaService } from '../infrastructure/kafka';
import { redisService } from '../infrastructure/redis';
import { apiResponse } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { nowIso } from '../utils/date';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  return apiResponse.ok(res, {
    status: 'ok',
    service: env.APP_NAME,
    version: env.APP_VERSION,
    uptimeSec: Math.round(process.uptime()),
    timestamp: nowIso(),
  });
});

router.get('/live', (_req: Request, res: Response) => {
  return apiResponse.ok(res, { status: 'alive', timestamp: nowIso() });
});

router.get(
  '/ready',
  asyncHandler(async (_req: Request, res: Response) => {
    const [dbOk, redisOk] = await Promise.all([checkDatabaseHealth(), redisService.ping()]);
    const kafkaOk = kafkaService.isConnected();

    const allHealthy = dbOk && redisOk && kafkaOk;
    const statusCode = allHealthy ? 200 : 503;

    return res.status(statusCode).json({
      success: allHealthy,
      data: {
        status: allHealthy ? 'ready' : 'degraded',
        checks: {
          database: dbOk ? 'up' : 'down',
          redis: env.REDIS_ENABLED ? (redisOk ? 'up' : 'down') : 'disabled',
          kafka: env.KAFKA_ENABLED ? (kafkaOk ? 'up' : 'down') : 'disabled',
        },
        timestamp: nowIso(),
      },
    });
  }),
);

export const healthRoutes = router;
