import { Request, Response, Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { metricsRegistry } from '../utils/metrics';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req: Request, res: Response) => {
    res.setHeader('Content-Type', metricsRegistry.contentType);
    const metrics = await metricsRegistry.metrics();
    res.status(200).send(metrics);
  }),
);

export const metricsRoutes = router;
