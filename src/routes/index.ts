import { Router } from 'express';
import { authRoutes } from '../modules/auth/auth.routes';
import { itemRoutes } from '../modules/items/item.routes';
import { integrationRoutes } from './integration.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/items', itemRoutes);
router.use('/integrations', integrationRoutes);

export const apiV1Routes = router;
