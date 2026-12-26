import axios from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { ExternalServiceError } from '../../src/errors/AppError';
import { HttpClient } from '../../src/integrations/httpClient';
import { requestContext } from '../../src/utils/requestContext';

describe('HttpClient Integration', () => {
  it('propagates correlation headers and returns data', async () => {
    const mockRequest = vi.fn().mockResolvedValue({ status: 200, data: { ok: true } });
    const interceptorsUse = vi.fn();

    vi.spyOn(axios, 'create').mockReturnValueOnce({
      request: mockRequest,
      interceptors: {
        request: { use: interceptorsUse },
      },
    } as unknown as ReturnType<typeof axios.create>);

    const client = new HttpClient({
      serviceName: 'DemoAPI',
      baseURL: 'https://api.example.com',
      maxRetries: 0,
    });

    const data = await requestContext.run(
      { correlationId: 'corr-abc', requestId: 'req-xyz' },
      () => client.get<{ ok: boolean }>('/status'),
    );

    expect(data).toEqual({ ok: true });
    expect(interceptorsUse).toHaveBeenCalledTimes(1);

    // Verify interceptor injects correlation headers
    const interceptorFn = interceptorsUse.mock.calls[0][0];
    const reqConfig = requestContext.run(
      { correlationId: 'corr-abc', requestId: 'req-xyz' },
      () => interceptorFn({ headers: {} }),
    );
    expect(reqConfig.headers['X-Correlation-ID']).toBe('corr-abc');
    expect(reqConfig.headers['X-Request-ID']).toBe('req-xyz');
  });

  it('normalizes upstream failures into ExternalServiceError', async () => {
    const mockRequest = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    vi.spyOn(axios, 'create').mockReturnValueOnce({
      request: mockRequest,
      interceptors: { request: { use: vi.fn() } },
    } as unknown as ReturnType<typeof axios.create>);

    const client = new HttpClient({
      serviceName: 'DemoAPI',
      baseURL: 'https://api.example.com',
      maxRetries: 0,
    });

    await expect(client.get('/broken')).rejects.toThrow(ExternalServiceError);
  });
});
