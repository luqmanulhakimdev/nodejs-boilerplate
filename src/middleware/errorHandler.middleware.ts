import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError, NotFoundError } from '../errors/AppError';
import { logger } from '../utils/logger';
import { requestContext } from '../utils/requestContext';

interface PgError extends Error {
  code?: string;
  detail?: string;
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl}`));
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected internal error occurred';
  let details: unknown;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
      code: issue.code,
    }));
  } else if (err instanceof SyntaxError && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON request body';
  } else {
    const pgErr = err as PgError;
    if (pgErr.code === '23505') {
      statusCode = 409;
      code = 'UNIQUE_VIOLATION';
      message = 'Resource already exists';
    } else if (pgErr.code === '23503') {
      statusCode = 400;
      code = 'FOREIGN_KEY_VIOLATION';
      message = 'Referenced resource does not exist';
    } else if (pgErr.code === '22P02') {
      statusCode = 400;
      code = 'INVALID_INPUT_SYNTAX';
      message = 'Invalid identifier or input format';
    }
  }

  const logMeta = {
    err,
    statusCode,
    code,
    method: req.method,
    path: req.originalUrl,
  };

  if (statusCode >= 500) {
    logger.error(logMeta, 'Unhandled server error');
  } else {
    logger.warn(logMeta, 'Operational request error');
  }

  const responseBody: Record<string, unknown> = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(env.NODE_ENV === 'development' && statusCode >= 500 ? { stack: err.stack } : {}),
    },
    correlationId: requestContext.getCorrelationId(),
  };

  res.status(statusCode).json(responseBody);
}
