import cron, { ScheduledTask } from 'node-cron';
import { env } from '../config/env';
import { cleanupExpiredMemoryIdempotencyRecords } from '../middleware/idempotency.middleware';
import { logger } from '../utils/logger';
import { scheduledJobRunsTotal } from '../utils/metrics';

export interface JobDefinition {
  name: string;
  cronExpression: string;
  handler: () => Promise<void> | void;
}

class JobScheduler {
  private tasks = new Map<string, ScheduledTask>();

  register(job: JobDefinition): void {
    if (!cron.validate(job.cronExpression)) {
      throw new Error(`Invalid cron expression '${job.cronExpression}' for job '${job.name}'`);
    }

    const task = cron.schedule(
      job.cronExpression,
      async () => {
        const start = Date.now();
        logger.info({ jobName: job.name }, 'Scheduled job started');
        try {
          await job.handler();
          scheduledJobRunsTotal.inc({ job_name: job.name, status: 'success' });
          logger.info(
            { jobName: job.name, durationMs: Date.now() - start },
            'Scheduled job completed',
          );
        } catch (error) {
          scheduledJobRunsTotal.inc({ job_name: job.name, status: 'error' });
          logger.error({ err: error, jobName: job.name }, 'Scheduled job failed');
        }
      },
      { scheduled: false },
    );

    this.tasks.set(job.name, task);
  }

  startAll(): void {
    if (!env.SCHEDULER_ENABLED) {
      logger.info('Scheduler is disabled via configuration');
      return;
    }

    for (const [name, task] of this.tasks.entries()) {
      task.start();
      logger.info({ jobName: name }, 'Scheduled job registered and started');
    }
  }

  stopAll(): void {
    for (const [name, task] of this.tasks.entries()) {
      task.stop();
      logger.info({ jobName: name }, 'Scheduled job stopped');
    }
    this.tasks.clear();
  }

  listJobs(): string[] {
    return Array.from(this.tasks.keys());
  }
}

export const jobScheduler = new JobScheduler();

export function registerDefaultJobs(): void {
  jobScheduler.register({
    name: 'cleanup-expired-idempotency-keys',
    cronExpression: env.CLEANUP_JOB_CRON,
    handler: () => {
      const removed = cleanupExpiredMemoryIdempotencyRecords();
      logger.debug({ removed }, 'Cleaned up expired in-memory idempotency records');
    },
  });

  jobScheduler.register({
    name: 'system-heartbeat',
    cronExpression: env.HEARTBEAT_JOB_CRON,
    handler: () => {
      const memory = process.memoryUsage();
      logger.info(
        {
          uptimeSec: Math.round(process.uptime()),
          rssMb: Number((memory.rss / 1024 / 1024).toFixed(2)),
          heapUsedMb: Number((memory.heapUsed / 1024 / 1024).toFixed(2)),
        },
        'System heartbeat',
      );
    },
  });
}
