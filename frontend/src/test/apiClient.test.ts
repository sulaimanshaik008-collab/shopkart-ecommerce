import { beforeEach, describe, expect, it } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { apiClient, ApiError, normalizeAxiosError } from '../services/apiClient';
import { clearAuthToken, setAuthToken } from '../services/tokenStorage';

function makeAxiosError(
  status: number | null,
  data?: unknown,
  code?: string
): AxiosError {
  const headers = new AxiosHeaders();
  const err = new AxiosError('Request failed', code, undefined, undefined, status
    ? {
        status,
        statusText: 'Error',
        headers,
        config: { headers },
        data,
      }
    : undefined);
  return err;
}

describe('apiClient error normalization and JWT interceptor', () => {
  beforeEach(() => {
    clearAuthToken();
  });

  it('normalizes 400 validation errors with fieldErrors', () => {
    const err = makeAxiosError(400, {
      success: false,
      message: 'Validation failed',
      data: { 'shippingAddress.street': 'Street address is required' },
    });
    const normalized = normalizeAxiosError(err);
    expect(normalized).toBeInstanceOf(ApiError);
    expect(normalized.status).toBe(400);
    expect(normalized.message).toBe('Validation failed');
    expect(normalized.fieldErrors?.['shippingAddress.street']).toBe(
      'Street address is required'
    );
  });

  it('normalizes 401, 403, 404, 409, 422, 500, timeout, and network failures', () => {
    expect(normalizeAxiosError(makeAxiosError(401)).message).toContain('session');
    expect(normalizeAxiosError(makeAxiosError(403)).message).toContain('permission');
    expect(normalizeAxiosError(makeAxiosError(404)).status).toBe(404);
    expect(normalizeAxiosError(makeAxiosError(409, { message: 'SKU exists' })).message).toBe('SKU exists');
    expect(normalizeAxiosError(makeAxiosError(422, { message: 'Insufficient stock' })).message).toBe('Insufficient stock');
    expect(normalizeAxiosError(makeAxiosError(500)).status).toBe(500);

    const timeout = normalizeAxiosError(makeAxiosError(null, undefined, 'ECONNABORTED'));
    expect(timeout.isTimeout).toBe(true);
    expect(timeout.status).toBeNull();

    const network = normalizeAxiosError(makeAxiosError(null));
    expect(network.isNetworkError).toBe(true);
  });

  it('attaches Bearer token only when a valid stored JWT exists', async () => {
    const handlers = (
      apiClient.interceptors.request as unknown as {
        handlers: Array<{ fulfilled: (config: { headers: AxiosHeaders }) => { headers: AxiosHeaders } }>;
      }
    ).handlers;
    const reqInterceptor = handlers[0].fulfilled;

    const withoutToken = reqInterceptor({ headers: new AxiosHeaders() });
    expect(withoutToken.headers.get('Authorization')).toBeUndefined();

    setAuthToken('jwt-test-token-value');
    const withToken = reqInterceptor({ headers: new AxiosHeaders() });
    expect(withToken.headers.get('Authorization')).toBe('Bearer jwt-test-token-value');
  });
});
