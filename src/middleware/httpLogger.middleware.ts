import { NextFunction, Request, Response } from 'express';
import { formatDurationMs } from '../utils/date';
import { logger } from '../utils/logger';

export function httpLoggerMiddleware(req: Request, res: Response, next: NextFunction): void {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = formatDurationMs(start);
    const logPayload = {
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    };

    if (res.statusCode >= 500) {
      logger.error(logPayload, 'HTTP request failed');
    } else if (res.statusCode >= 400) {
      logger.warn(logPayload, 'HTTP request warning');
    } else {
      logger.info(logPayload, 'HTTP request completed');
    }
  });

  next();
}
