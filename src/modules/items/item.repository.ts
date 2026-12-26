import { db } from '../../database/connection';
import { PaginationParams } from '../../utils/pagination';

export type ItemStatus = 'draft' | 'active' | 'archived';

export interface ItemEntity {
  id: string;
  name: string;
  description: string | null;
  price: string | number;
  stock: number;
  status: ItemStatus;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface ItemFilter {
  status?: ItemStatus;
  search?: string;
}

export interface CreateItemData {
  name: string;
  description?: string | null;
  price: number;
  stock: number;
  status: ItemStatus;
  created_by?: string | null;
}

export interface UpdateItemData {
  name?: string;
  description?: string | null;
  price?: number;
  stock?: number;
  status?: ItemStatus;
}

export interface IItemRepository {
  findAll(
    pagination: PaginationParams,
    filter: ItemFilter,
  ): Promise<{ items: ItemEntity[]; total: number }>;
  findById(id: string): Promise<ItemEntity | undefined>;
  create(data: CreateItemData): Promise<ItemEntity>;
  update(id: string, data: UpdateItemData): Promise<ItemEntity | undefined>;
  delete(id: string): Promise<boolean>;
}

export class ItemRepository implements IItemRepository {
  private readonly tableName = 'items';

  async findAll(
    pagination: PaginationParams,
    filter: ItemFilter,
  ): Promise<{ items: ItemEntity[]; total: number }> {
    const baseQuery = db<ItemEntity>(this.tableName).modify((qb) => {
      if (filter.status) {
        qb.where('status', filter.status);
      }
      if (filter.search) {
        qb.where((sub) => {
          sub
            .whereILike('name', `%${filter.search}%`)
            .orWhereILike('description', `%${filter.search}%`);
        });
      }
    });

    const [{ count }] = await baseQuery.clone().count<{ count: string }[]>('* as count');
    const items = await baseQuery
      .clone()
      .orderBy(pagination.sortBy, pagination.sortOrder)
      .limit(pagination.limit)
      .offset(pagination.offset)
      .select('*');

    return { items, total: Number(count ?? 0) };
  }

  async findById(id: string): Promise<ItemEntity | undefined> {
    return db<ItemEntity>(this.tableName).where({ id }).first();
  }

  async create(data: CreateItemData): Promise<ItemEntity> {
    const [created] = await db<ItemEntity>(this.tableName).insert(data).returning('*');
    return created;
  }

  async update(id: string, data: UpdateItemData): Promise<ItemEntity | undefined> {
    const [updated] = await db<ItemEntity>(this.tableName)
      .where({ id })
      .update({
        ...data,
        updated_at: db.fn.now(),
      })
      .returning('*');
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const deletedCount = await db<ItemEntity>(this.tableName).where({ id }).del();
    return deletedCount > 0;
  }
}

export const itemRepository = new ItemRepository();
