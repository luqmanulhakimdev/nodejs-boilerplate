import { Response } from 'express';
import { requestContext } from './requestContext';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message?: string;
  data: T;
  meta?: Record<string, unknown>;
  correlationId?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  correlationId?: string;
}

export const apiResponse = {
  ok<T>(res: Response, data: T, message?: string, meta?: Record<string, unknown>): Response {
    const payload: ApiSuccessResponse<T> = {
      success: true,
      ...(message ? { message } : {}),
      data,
      ...(meta ? { meta } : {}),
      correlationId: requestContext.getCorrelationId(),
    };
    return res.status(200).json(payload);
  },

  created<T>(res: Response, data: T, message = 'Created successfully'): Response {
    const payload: ApiSuccessResponse<T> = {
      success: true,
      message,
      data,
      correlationId: requestContext.getCorrelationId(),
    };
    return res.status(201).json(payload);
  },

  paginated<T>(
    res: Response,
    data: T[],
    pagination: PaginationMeta,
    message?: string,
  ): Response {
    const payload: ApiSuccessResponse<T[]> = {
      success: true,
      ...(message ? { message } : {}),
      data,
      meta: { pagination },
      correlationId: requestContext.getCorrelationId(),
    };
    return res.status(200).json(payload);
  },

  noContent(res: Response): Response {
    return res.status(204).send();
  },
};
