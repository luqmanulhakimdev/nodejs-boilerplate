import { Request, Response } from 'express';
import { apiResponse } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { ListItemsQuery } from './item.schema';
import { ItemService, itemService } from './item.service';

export class ItemController {
  constructor(private readonly service: ItemService = itemService) {}

  list = asyncHandler(async (req: Request, res: Response) => {
    const { items, pagination } = await this.service.list(req.query as unknown as ListItemsQuery);
    return apiResponse.paginated(res, items, pagination);
  });

  getById = asyncHandler(async (req: Request, res: Response) => {
    const item = await this.service.getById(req.params.id);
    return apiResponse.ok(res, item);
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const item = await this.service.create(req.body, req.user?.id);
    return apiResponse.created(res, item, 'Item created successfully');
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const item = await this.service.update(req.params.id, req.body);
    return apiResponse.ok(res, item, 'Item updated successfully');
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    await this.service.remove(req.params.id);
    return apiResponse.noContent(res);
  });
}

export const itemController = new ItemController();
