import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BadRequestError } from '../../src/errors/AppError';
import { authenticate, authorize } from '../../src/middleware/auth.middleware';
import { correlationIdMiddleware } from '../../src/middleware/correlationId.middleware';
import { errorHandler } from '../../src/middleware/errorHandler.middleware';
import {
  clearMemoryIdempotencyStore,
  idempotencyMiddleware,
} from '../../src/middleware/idempotency.middleware';
import { validate } from '../../src/middleware/validate.middleware';
import { authService } from '../../src/modules/auth/auth.service';

describe('Middleware', () => {
  beforeEach(() => {
    clearMemoryIdempotencyStore();
  });

  describe('correlationIdMiddleware', () => {
    it('generates correlation and request IDs when missing and echoes provided ones', async () => {
      const app = express();
      app.use(correlationIdMiddleware);
      app.get('/ping', (req, res) => {
        res.json({ correlationId: req.correlationId, requestId: req.requestId });
      });

      const autoRes = await request(app).get('/ping');
      expect(autoRes.status).toBe(200);
      expect(autoRes.headers['x-correlation-id']).toBeTruthy();
      expect(autoRes.body.correlationId).toBe(autoRes.headers['x-correlation-id']);

      const customRes = await request(app)
        .get('/ping')
        .set('X-Correlation-ID', 'corr-12345678');
      expect(customRes.headers['x-correlation-id']).toBe('corr-12345678');
      expect(customRes.body.correlationId).toBe('corr-12345678');
    });
  });

  describe('idempotencyMiddleware', () => {
    it('replays cached response for identical key and rejects payload mismatch', async () => {
      let counter = 0;
      const app = express();
      app.use(express.json());
      app.post('/orders', idempotencyMiddleware({ required: true }), (_req, res) => {
        counter += 1;
        res.status(201).json({ orderNumber: counter });
      });
      app.use(errorHandler);

      // Missing required key
      const missingRes = await request(app).post('/orders').send({ item: 'book' });
      expect(missingRes.status).toBe(400);

      // First valid request
      const firstRes = await request(app)
        .post('/orders')
        .set('Idempotency-Key', 'idem-key-0001')
        .send({ item: 'book' });
      expect(firstRes.status).toBe(201);
      expect(firstRes.body).toEqual({ orderNumber: 1 });
      expect(firstRes.headers['x-idempotency-replayed']).toBeUndefined();

      // Replay with same key & payload
      const replayRes = await request(app)
        .post('/orders')
        .set('Idempotency-Key', 'idem-key-0001')
        .send({ item: 'book' });
      expect(replayRes.status).toBe(201);
      expect(replayRes.body).toEqual({ orderNumber: 1 });
      expect(replayRes.headers['x-idempotency-replayed']).toBe('true');
      expect(counter).toBe(1);

      // Conflict when reusing same key with different payload
      const conflictRes = await request(app)
        .post('/orders')
        .set('Idempotency-Key', 'idem-key-0001')
        .send({ item: 'laptop' });
      expect(conflictRes.status).toBe(409);
    });
  });

  describe('authenticate & authorize', () => {
    it('enforces JWT authentication and role-based authorization', async () => {
      const app = express();
      app.get('/admin-only', authenticate, authorize('admin'), (req, res) => {
        res.json({ user: req.user });
      });
      app.use(errorHandler);

      const unauth = await request(app).get('/admin-only');
      expect(unauth.status).toBe(401);

      const userTokens = authService.generateTokens({
        id: 'u-1',
        email: 'user@example.com',
        role: 'user',
      });
      const forbidden = await request(app)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userTokens.accessToken}`);
      expect(forbidden.status).toBe(403);

      const adminTokens = authService.generateTokens({
        id: 'a-1',
        email: 'admin@example.com',
        role: 'admin',
      });
      const allowed = await request(app)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminTokens.accessToken}`);
      expect(allowed.status).toBe(200);
      expect(allowed.body.user.role).toBe('admin');
    });
  });

  describe('validate & errorHandler', () => {
    it('returns 422 with structured validation errors and handles AppError cleanly', async () => {
      const app = express();
      app.use(express.json());
      app.post(
        '/test',
        validate({ body: z.object({ name: z.string().min(3) }) }),
        (_req, _res, next) => next(new BadRequestError('Custom bad request')),
      );
      app.use(errorHandler);

      const invalid = await request(app).post('/test').send({ name: 'a' });
      expect(invalid.status).toBe(422);
      expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
      expect(invalid.body.error.details[0].field).toBe('name');

      const badReq = await request(app).post('/test').send({ name: 'valid' });
      expect(badReq.status).toBe(400);
      expect(badReq.body.error.message).toBe('Custom bad request');
    });
  });
});
