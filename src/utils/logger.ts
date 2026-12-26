import pino, { LoggerOptions } from 'pino';
import { env } from '../config/env';
import { requestContext } from './requestContext';

const isDev = env.NODE_ENV === 'development';
const isTest = env.NODE_ENV === 'test';

const options: LoggerOptions = {
  level: isTest ? 'silent' : env.LOG_LEVEL,
  base: {
    service: env.APP_NAME,
    version: env.APP_VERSION,
    env: env.NODE_ENV,
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'password',
      'passwordHash',
      'token',
      'accessToken',
      'refreshToken',
    ],
    censor: '[REDACTED]',
  },
  mixin() {
    const ctx = requestContext.get();
    if (!ctx) return {};
    return {
      correlationId: ctx.correlationId,
      requestId: ctx.requestId,
      ...(ctx.userId ? { userId: ctx.userId } : {}),
    };
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  ...(isDev
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
};

export const logger = pino(options);
