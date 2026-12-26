import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { idempotencyMiddleware } from '../../middleware/idempotency.middleware';
import { validate } from '../../middleware/validate.middleware';
import { itemController } from './item.controller';
import {
  createItemSchema,
  itemIdParamSchema,
  listItemsQuerySchema,
  updateItemSchema,
} from './item.schema';

const router = Router();

router.get('/', validate({ query: listItemsQuerySchema }), itemController.list);

router.get('/:id', validate({ params: itemIdParamSchema }), itemController.getById);

router.post(
  '/',
  authenticate,
  idempotencyMiddleware(),
  validate({ body: createItemSchema }),
  itemController.create,
);

router.patch(
  '/:id',
  authenticate,
  validate({ params: itemIdParamSchema, body: updateItemSchema }),
  itemController.update,
);

router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ params: itemIdParamSchema }),
  itemController.remove,
);

export const itemRoutes = router;
