import { env } from '../config/env';
import { HttpClient } from './httpClient';

export interface ExternalPost {
  userId: number;
  id: number;
  title: string;
  body: string;
}

export class ExternalCatalogClient {
  private readonly http: HttpClient;

  constructor(httpClient?: HttpClient) {
    this.http =
      httpClient ??
      new HttpClient({
        serviceName: 'ExternalCatalogAPI',
        baseURL: env.EXTERNAL_API_BASE_URL,
        timeoutMs: env.EXTERNAL_API_TIMEOUT_MS,
        maxRetries: env.EXTERNAL_API_MAX_RETRIES,
      });
  }

  async getPosts(limit = 5): Promise<ExternalPost[]> {
    return this.http.get<ExternalPost[]>('/posts', {
      params: { _limit: limit },
    });
  }

  async getPostById(id: number): Promise<ExternalPost> {
    return this.http.get<ExternalPost>(`/posts/${id}`);
  }
}

export const externalCatalogClient = new ExternalCatalogClient();
