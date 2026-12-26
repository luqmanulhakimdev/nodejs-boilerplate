import { NextFunction, Request, Response } from 'express';
import { generateUuid } from '../utils/crypto';
import { requestContext } from '../utils/requestContext';

export const CORRELATION_ID_HEADER = 'x-correlation-id';
export const REQUEST_ID_HEADER = 'x-request-id';

function readHeaderString(req: Request, headerName: string): string | undefined {
  const val = req.headers[headerName];
  if (typeof val === 'string' && val.trim().length > 0) {
    return val.trim();
  }
  if (Array.isArray(val) && val[0]?.trim()) {
    return val[0].trim();
  }
  return undefined;
}

export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const correlationId = readHeaderString(req, CORRELATION_ID_HEADER) ?? generateUuid();
  const requestId = readHeaderString(req, REQUEST_ID_HEADER) ?? generateUuid();

  req.correlationId = correlationId;
  req.requestId = requestId;

  res.setHeader('X-Correlation-ID', correlationId);
  res.setHeader('X-Request-ID', requestId);

  requestContext.run({ correlationId, requestId }, () => {
    next();
  });
}
