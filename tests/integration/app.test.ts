import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';

describe('Express Application HTTP Integration', () => {
  const app = createApp();

  it('GET /health returns 200 with standard & correlation headers', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-correlation-id']).toBeTruthy();
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.headers['x-api-version']).toBeTruthy();
  });

  it('GET /health/live returns 200 alive status', async () => {
    const res = await request(app).get('/health/live');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('alive');
  });

  it('GET /metrics exposes Prometheus metrics', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('http_requests_total');
  });

  it('returns standardized 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.correlationId).toBeTruthy();
  });

  it('protects authenticated routes and validates request payloads', async () => {
    const unauth = await request(app).post('/api/v1/items').send({ name: 'Test' });
    expect(unauth.status).toBe(401);

    const invalidLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: '' });
    expect(invalidLogin.status).toBe(422);
    expect(invalidLogin.body.error.code).toBe('VALIDATION_ERROR');
  });
});
