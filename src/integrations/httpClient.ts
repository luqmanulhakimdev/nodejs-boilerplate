import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';
import { env } from '../config/env';
import { ExternalServiceError } from '../errors/AppError';
import { logger } from '../utils/logger';
import { requestContext } from '../utils/requestContext';
import { withRetry } from '../utils/retry';

export interface HttpClientConfig {
  serviceName: string;
  baseURL: string;
  timeoutMs?: number;
  maxRetries?: number;
  defaultHeaders?: Record<string, string>;
}

function isRetryableAxiosError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  if (!error.response) return true; // network error / timeout
  const status = error.response.status;
  return status >= 500 || status === 429;
}

export class HttpClient {
  private readonly client: AxiosInstance;
  private readonly serviceName: string;
  private readonly maxRetries: number;

  constructor(config: HttpClientConfig) {
    this.serviceName = config.serviceName;
    this.maxRetries = config.maxRetries ?? env.EXTERNAL_API_MAX_RETRIES;

    this.client = axios.create({
      baseURL: config.baseURL,
      timeout: config.timeoutMs ?? env.EXTERNAL_API_TIMEOUT_MS,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...config.defaultHeaders,
      },
    });

    this.client.interceptors.request.use((reqConfig) => {
      const correlationId = requestContext.getCorrelationId();
      const requestId = requestContext.getRequestId();
      if (correlationId) {
        reqConfig.headers['X-Correlation-ID'] = correlationId;
      }
      if (requestId) {
        reqConfig.headers['X-Request-ID'] = requestId;
      }
      return reqConfig;
    });
  }

  async request<T>(config: AxiosRequestConfig): Promise<T> {
    const start = Date.now();
    try {
      const response = await withRetry(
        async () => this.client.request<T>(config),
        {
          maxRetries: this.maxRetries,
          baseDelayMs: 250,
          shouldRetry: isRetryableAxiosError,
        },
      );

      logger.debug(
        {
          service: this.serviceName,
          method: config.method ?? 'GET',
          url: config.url,
          status: response.status,
          durationMs: Date.now() - start,
        },
        'External API request succeeded',
      );

      return response.data;
    } catch (error) {
      const axiosErr = error as AxiosError;
      logger.error(
        {
          service: this.serviceName,
          method: config.method ?? 'GET',
          url: config.url,
          status: axiosErr.response?.status,
          durationMs: Date.now() - start,
          err: axiosErr.message,
        },
        'External API request failed',
      );

      throw new ExternalServiceError(
        this.serviceName,
        axiosErr.message || 'Upstream request failed',
        {
          status: axiosErr.response?.status,
          url: config.url,
        },
      );
    }
  }

  get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.request<T>({ ...config, method: 'GET', url });
  }

  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return this.request<T>({ ...config, method: 'POST', url, data });
  }

  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return this.request<T>({ ...config, method: 'PUT', url, data });
  }

  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.request<T>({ ...config, method: 'DELETE', url });
  }
}
