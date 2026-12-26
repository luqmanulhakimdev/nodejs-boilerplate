import client, { Counter, Gauge, Histogram, Registry } from 'prom-client';
import { env } from '../config/env';

export const metricsRegistry = new Registry();

metricsRegistry.setDefaultLabels({
  service: env.APP_NAME,
  env: env.NODE_ENV,
});

client.collectDefaultMetrics({
  register: metricsRegistry,
  prefix: 'nodejs_app_',
});

export const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests processed',
  labelNames: ['method', 'route', 'status_code'] as const,
  registers: [metricsRegistry],
});

export const httpRequestDurationSeconds = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [metricsRegistry],
});

export const httpRequestsInFlight = new Gauge({
  name: 'http_requests_in_flight',
  help: 'Number of HTTP requests currently in progress',
  registers: [metricsRegistry],
});

export const kafkaEventsPublishedTotal = new Counter({
  name: 'kafka_events_published_total',
  help: 'Total number of Kafka events published',
  labelNames: ['topic', 'status'] as const,
  registers: [metricsRegistry],
});

export const scheduledJobRunsTotal = new Counter({
  name: 'scheduled_job_runs_total',
  help: 'Total number of scheduled job executions',
  labelNames: ['job_name', 'status'] as const,
  registers: [metricsRegistry],
});
