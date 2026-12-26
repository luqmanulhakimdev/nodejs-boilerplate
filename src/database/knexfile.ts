import type { Knex } from 'knex';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const connectionString =
  process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/app_db';

const baseConfig: Knex.Config = {
  client: 'pg',
  connection: connectionString,
  pool: {
    min: Number(process.env.DB_POOL_MIN ?? 2),
    max: Number(process.env.DB_POOL_MAX ?? 10),
  },
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    tableName: 'knex_migrations',
    extension: 'ts',
  },
  seeds: {
    directory: path.join(__dirname, 'seeds'),
    extension: 'ts',
  },
};

const config: Record<string, Knex.Config> = {
  development: baseConfig,
  test: baseConfig,
  production: {
    ...baseConfig,
    migrations: {
      ...baseConfig.migrations,
      extension: 'js',
    },
    seeds: {
      ...baseConfig.seeds,
      extension: 'js',
    },
  },
};

export default config;
