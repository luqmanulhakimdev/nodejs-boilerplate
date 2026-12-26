import { NextFunction, Request, RequestHandler, Response } from 'express';
import { env } from '../config/env';
import { BadRequestError, ConflictError } from '../errors/AppError';
import { redisService } from '../infrastructure/redis';
import { sha256 } from '../utils/crypto';

export const IDEMPOTENCY_HEADER = 'idempotency-key';

interface StoredIdempotencyRecord {
  status: 'in_progress' | 'completed';
  requestHash: string;
  statusCode?: number;
  body?: unknown;
  expiresAt: number;
}

export interface IdempotencyOptions {
  required?: boolean;
  ttlSeconds?: number;
}

// Fallback in-memory store when Redis is disabled or unavailable (e.g. local dev / unit tests)
const memoryStore = new Map<string, StoredIdempotencyRecord>();

export function clearMemoryIdempotencyStore(): void {
  memoryStore.clear();
}

export function cleanupExpiredMemoryIdempotencyRecords(): number {
  const now = Date.now();
  let removed = 0;
  for (const [key, record] of memoryStore.entries()) {
    if (record.expiresAt <= now) {
      memoryStore.delete(key);
      removed++;
    }
  }
  return removed;
}

async function getRecord(cacheKey: string): Promise<StoredIdempotencyRecord | null> {
  if (redisService.isReady()) {
    return redisService.get<StoredIdempotencyRecord>(cacheKey);
  }
  const entry = memoryStore.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryStore.delete(cacheKey);
    return null;
  }
  return entry;
}

async function setRecord(
  cacheKey: string,
  record: StoredIdempotencyRecord,
  ttlSeconds: number,
): Promise<void> {
  if (redisService.isReady()) {
    await redisService.set(cacheKey, record, ttlSeconds);
  } else {
    memoryStore.set(cacheKey, record);
  }
}

async function deleteRecord(cacheKey: string): Promise<void> {
  if (redisService.isReady()) {
    await redisService.del(cacheKey);
  } else {
    memoryStore.delete(cacheKey);
  }
}

export function idempotencyMiddleware(options: IdempotencyOptions = {}): RequestHandler {
  const { required = false, ttlSeconds = env.IDEMPOTENCY_TTL_SECONDS } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    const rawKey = req.headers[IDEMPOTENCY_HEADER];
    const idempotencyKey = typeof rawKey === 'string' ? rawKey.trim() : '';

    if (!idempotencyKey) {
      if (required) {
        next(new BadRequestError(`Missing required '${IDEMPOTENCY_HEADER}' header`));
        return;
      }
      next();
      return;
    }

    if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      next(new BadRequestError('Idempotency-Key must be between 8 and 128 characters'));
      return;
    }

    const scope = `${req.method}:${req.baseUrl}${req.path}:${req.user?.id ?? 'anonymous'}`;
    const cacheKey = `idempotency:${sha256(`${scope}:${idempotencyKey}`)}`;
    const requestHash = sha256(JSON.stringify(req.body ?? {}));

    try {
      const existing = await getRecord(cacheKey);
      if (existing) {
        if (existing.requestHash !== requestHash) {
          next(
            new ConflictError(
              'Idempotency-Key was already used with a different request payload',
            ),
          );
          return;
        }

        if (existing.status === 'in_progress') {
          next(new ConflictError('A request with this Idempotency-Key is currently in progress'));
          return;
        }

        res.setHeader('X-Idempotency-Replayed', 'true');
        res.status(existing.statusCode ?? 200).json(existing.body);
        return;
      }

      // Reserve the key while processing
      const lockRecord: StoredIdempotencyRecord = {
        status: 'in_progress',
        requestHash,
        expiresAt: Date.now() + 60_000,
      };
      await setRecord(cacheKey, lockRecord, 60);

      // Intercept res.json to persist the completed response
      const originalJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        if (res.statusCode < 500) {
          const completedRecord: StoredIdempotencyRecord = {
            status: 'completed',
            requestHash,
            statusCode: res.statusCode,
            body,
            expiresAt: Date.now() + ttlSeconds * 1000,
          };
          void setRecord(cacheKey, completedRecord, ttlSeconds);
        } else {
          void deleteRecord(cacheKey);
        }
        return originalJson(body);
      }) as Response['json'];

      res.on('close', () => {
        if (!res.writableEnded) {
          void deleteRecord(cacheKey);
        }
      });

      next();
    } catch (error) {
      next(error);
    }
  };
}
