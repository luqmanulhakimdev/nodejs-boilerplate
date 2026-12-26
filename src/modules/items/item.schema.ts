import { z } from 'zod';

export const itemStatusEnum = z.enum(['draft', 'active', 'archived']);

export const createItemSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(150),
  description: z.string().trim().max(2000).nullable().optional(),
  price: z.coerce.number().min(0, 'Price must be non-negative'),
  stock: z.coerce.number().int().min(0, 'Stock must be a non-negative integer').default(0),
  status: itemStatusEnum.default('active'),
});

export const updateItemSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    price: z.coerce.number().min(0).optional(),
    stock: z.coerce.number().int().min(0).optional(),
    status: itemStatusEnum.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const itemIdParamSchema = z.object({
  id: z.string().uuid('Item ID must be a valid UUID'),
});

export const listItemsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  status: itemStatusEnum.optional(),
  search: z.string().trim().max(100).optional(),
  sortBy: z.enum(['created_at', 'updated_at', 'name', 'price', 'stock']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
export type ListItemsQuery = z.infer<typeof listItemsQuerySchema>;
