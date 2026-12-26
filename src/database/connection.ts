import knex, { Knex } from 'knex';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import knexConfig from './knexfile';

const environment = env.NODE_ENV;
const selectedConfig = knexConfig[environment] ?? knexConfig.development;

export const db: Knex = knex(selectedConfig);

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await db.raw('SELECT 1');
    return true;
  } catch (error) {
    logger.error({ err: error }, 'Database health check failed');
    return false;
  }
}

export async function closeDatabase(): Promise<void> {
  await db.destroy();
  logger.info('Database connection pool closed');
}
