import { NotFoundError } from '../../errors/AppError';
import { KAFKA_TOPICS, kafkaService } from '../../infrastructure/kafka';
import { redisService } from '../../infrastructure/redis';
import { PaginationMeta } from '../../utils/apiResponse';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { IItemRepository, ItemEntity, itemRepository, ItemStatus } from './item.repository';
import { CreateItemInput, ListItemsQuery, UpdateItemInput } from './item.schema';

export interface ItemDto {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  status: ItemStatus;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ITEM_CACHE_TTL_SECONDS = 300;
const itemCacheKey = (id: string) => `items:${id}`;

function toItemDto(entity: ItemEntity): ItemDto {
  return {
    id: entity.id,
    name: entity.name,
    description: entity.description,
    price: Number(entity.price),
    stock: entity.stock,
    status: entity.status,
    createdBy: entity.created_by,
    createdAt: entity.created_at,
    updatedAt: entity.updated_at,
  };
}

export class ItemService {
  constructor(private readonly repo: IItemRepository = itemRepository) {}

  async list(
    query: ListItemsQuery,
  ): Promise<{ items: ItemDto[]; pagination: PaginationMeta }> {
    const paginationParams = parsePagination(query as Record<string, unknown>, {
      allowedSortFields: ['created_at', 'updated_at', 'name', 'price', 'stock'],
      defaultSortBy: 'created_at',
      defaultSortOrder: 'desc',
    });

    const { items, total } = await this.repo.findAll(paginationParams, {
      status: query.status,
      search: query.search,
    });

    return {
      items: items.map(toItemDto),
      pagination: buildPaginationMeta(total, paginationParams.page, paginationParams.limit),
    };
  }

  async getById(id: string): Promise<ItemDto> {
    const cached = await redisService.get<ItemDto>(itemCacheKey(id));
    if (cached) {
      return cached;
    }

    const item = await this.repo.findById(id);
    if (!item) {
      throw new NotFoundError('Item');
    }

    const dto = toItemDto(item);
    await redisService.set(itemCacheKey(id), dto, ITEM_CACHE_TTL_SECONDS);
    return dto;
  }

  async create(input: CreateItemInput, userId?: string): Promise<ItemDto> {
    const created = await this.repo.create({
      name: input.name,
      description: input.description ?? null,
      price: input.price,
      stock: input.stock,
      status: input.status,
      created_by: userId ?? null,
    });

    const dto = toItemDto(created);
    await redisService.set(itemCacheKey(dto.id), dto, ITEM_CACHE_TTL_SECONDS);
    await kafkaService.publish(KAFKA_TOPICS.ITEM_EVENTS, 'item.created', dto, dto.id);

    return dto;
  }

  async update(id: string, input: UpdateItemInput): Promise<ItemDto> {
    const updated = await this.repo.update(id, input);
    if (!updated) {
      throw new NotFoundError('Item');
    }

    const dto = toItemDto(updated);
    await redisService.set(itemCacheKey(id), dto, ITEM_CACHE_TTL_SECONDS);
    await kafkaService.publish(KAFKA_TOPICS.ITEM_EVENTS, 'item.updated', dto, dto.id);

    return dto;
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Item');
    }

    await redisService.del(itemCacheKey(id));
    await kafkaService.publish(KAFKA_TOPICS.ITEM_EVENTS, 'item.deleted', { id }, id);
  }
}

export const itemService = new ItemService();
