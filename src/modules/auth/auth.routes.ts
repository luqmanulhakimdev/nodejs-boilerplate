import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { idempotencyMiddleware } from '../../middleware/idempotency.middleware';
import { validate } from '../../middleware/validate.middleware';
import { authController } from './auth.controller';
import { loginSchema, refreshTokenSchema, registerSchema } from './auth.schema';

const router = Router();

router.post(
  '/register',
  idempotencyMiddleware(),
  validate({ body: registerSchema }),
  authController.register,
);

router.post('/login', validate({ body: loginSchema }), authController.login);

router.post('/refresh', validate({ body: refreshTokenSchema }), authController.refresh);

router.get('/me', authenticate, authController.me);

export const authRoutes = router;
