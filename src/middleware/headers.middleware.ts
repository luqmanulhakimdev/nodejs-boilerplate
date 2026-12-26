import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';

export function standardHeadersMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-API-Version', env.APP_VERSION);
  res.setHeader('X-Service-Name', env.APP_NAME);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store');
  next();
}
