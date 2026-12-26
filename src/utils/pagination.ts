import { PaginationMeta } from './apiResponse';

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface PaginationOptions {
  defaultLimit?: number;
  maxLimit?: number;
  allowedSortFields?: string[];
  defaultSortBy?: string;
  defaultSortOrder?: 'asc' | 'desc';
}

export function parsePagination(
  query: Record<string, unknown>,
  options: PaginationOptions = {},
): PaginationParams {
  const {
    defaultLimit = 20,
    maxLimit = 100,
    allowedSortFields = ['created_at'],
    defaultSortBy = 'created_at',
    defaultSortOrder = 'desc',
  } = options;

  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);

  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;
  const offset = (page - 1) * limit;

  const requestedSortBy = typeof query.sortBy === 'string' ? query.sortBy : defaultSortBy;
  const sortBy = allowedSortFields.includes(requestedSortBy) ? requestedSortBy : defaultSortBy;

  const requestedOrder =
    typeof query.sortOrder === 'string' ? query.sortOrder.toLowerCase() : defaultSortOrder;
  const sortOrder: 'asc' | 'desc' =
    requestedOrder === 'asc' || requestedOrder === 'desc' ? requestedOrder : defaultSortOrder;

  return { page, limit, offset, sortBy, sortOrder };
}

export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  const safeTotal = Math.max(0, total);
  const totalPages = Math.max(1, Math.ceil(safeTotal / limit));
  return {
    page,
    limit,
    total: safeTotal,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}
