import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../utils/logger';

class RedisClientManager {
  private client: Redis | null = null;
  private connected = false;

  async connect(): Promise<void> {
    if (!env.REDIS_ENABLED) {
      logger.info('Redis is disabled via configuration');
      return;
    }

    if (this.client) return;

    this.client = new Redis(env.REDIS_URL, {
      keyPrefix: env.REDIS_KEY_PREFIX,
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 200, 2000);
      },
    });

    this.client.on('connect', () => {
      this.connected = true;
      logger.info('Redis connected');
    });

    this.client.on('error', (err) => {
      logger.error({ err }, 'Redis connection error');
    });

    this.client.on('close', () => {
      this.connected = false;
      logger.warn('Redis connection closed');
    });

    await this.client.connect();
  }

  getClient(): Redis | null {
    return this.client;
  }

  isReady(): boolean {
    return this.connected && this.client?.status === 'ready';
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.isReady() || !this.client) return null;
    const raw = await this.client.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    if (!this.isReady() || !this.client) return;
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    if (ttlSeconds && ttlSeconds > 0) {
      await this.client.set(key, serialized, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, serialized);
    }
  }

  async setNx(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    if (!this.isReady() || !this.client) return true;
    const result = await this.client.set(key, value, 'EX', ttlSeconds, 'NX');
    return result === 'OK';
  }

  async del(key: string): Promise<void> {
    if (!this.isReady() || !this.client) return;
    await this.client.del(key);
  }

  async getOrSet<T>(key: string, ttlSeconds: number, fetcher: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }
    const fresh = await fetcher();
    await this.set(key, fresh, ttlSeconds);
    return fresh;
  }

  async ping(): Promise<boolean> {
    if (!env.REDIS_ENABLED) return true;
    if (!this.client) return false;
    try {
      const pong = await this.client.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.client = null;
      this.connected = false;
      logger.info('Redis disconnected');
    }
  }
}

export const redisService = new RedisClientManager();
