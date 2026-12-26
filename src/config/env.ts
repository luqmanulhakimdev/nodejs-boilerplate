import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    return val.toLowerCase() === 'true' || val === '1';
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_NAME: z.string().default('nodejs-express-boilerplate'),
  APP_VERSION: z.string().default('1.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  API_PREFIX: z.string().default('/api/v1'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CORS_ORIGINS: z.string().default('*'),

  // Security & Auth
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-access-secret-change-in-production'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-refresh-secret-change-in-production'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(10),

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(100),

  // Database
  DATABASE_URL: z
    .string()
    .default('postgres://postgres:postgres@localhost:5432/app_db'),
  DB_POOL_MIN: z.coerce.number().int().min(0).default(2),
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),

  // Redis
  REDIS_ENABLED: booleanString.default(false),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  REDIS_KEY_PREFIX: z.string().default('app:'),
  IDEMPOTENCY_TTL_SECONDS: z.coerce.number().int().positive().default(86_400),

  // Kafka
  KAFKA_ENABLED: booleanString.default(false),
  KAFKA_CLIENT_ID: z.string().default('nodejs-express-boilerplate'),
  KAFKA_BROKERS: z.string().default('localhost:9092'),
  KAFKA_GROUP_ID: z.string().default('nodejs-express-boilerplate-group'),

  // Scheduler
  SCHEDULER_ENABLED: booleanString.default(false),
  CLEANUP_JOB_CRON: z.string().default('0 * * * *'),
  HEARTBEAT_JOB_CRON: z.string().default('*/5 * * * *'),

  // External API Integration
  EXTERNAL_API_BASE_URL: z.string().url().default('https://jsonplaceholder.typicode.com'),
  EXTERNAL_API_TIMEOUT_MS: z.coerce.number().int().positive().default(5_000),
  EXTERNAL_API_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): EnvConfig {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}

export const env: EnvConfig = loadEnv();
