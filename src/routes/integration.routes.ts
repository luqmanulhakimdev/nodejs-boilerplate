import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { externalCatalogClient } from '../integrations/externalCatalog.client';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { apiResponse } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

const catalogQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

router.get(
  '/catalog',
  authenticate,
  validate({ query: catalogQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const limit = Number(req.query.limit ?? 5);
    const posts = await externalCatalogClient.getPosts(limit);
    return apiResponse.ok(res, posts, 'Fetched external catalog items');
  }),
);

export const integrationRoutes = router;
