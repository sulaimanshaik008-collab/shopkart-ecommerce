import axios, { AxiosError, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { getAuthToken } from './tokenStorage';

/**
 * Spring Boot REST API base URL and mock-mode toggle.
 */
const fallbackApiBaseUrl = import.meta.env.PROD
  ? '/api/v1'
  : 'http://localhost:8080/api/v1';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || fallbackApiBaseUrl;

export const IS_MOCK_MODE = import.meta.env.VITE_USE_MOCK_DATA === 'true';

/**
 * Standard Spring Boot response envelope returned by all `/api/**` endpoints.
 */
export interface BackendApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiErrorOptions {
  status: number | null;
  message: string;
  fieldErrors?: Record<string, string>;
  isNetworkError?: boolean;
  isTimeout?: boolean;
  originalError?: unknown;
}

/**
 * Normalized API error preserving HTTP status, backend message, and validation fields.
 */
export class ApiError extends Error {
  readonly status: number | null;
  readonly fieldErrors?: Record<string, string>;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;
  readonly originalError?: unknown;

  constructor(options: ApiErrorOptions) {
    super(options.message);
    this.name = 'ApiError';
    this.status = options.status;
    this.fieldErrors = options.fieldErrors;
    this.isNetworkError = Boolean(options.isNetworkError);
    this.isTimeout = Boolean(options.isTimeout);
    this.originalError = options.originalError;
  }
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * Allows AuthContext (Phase 4.3) to react to 401 responses without circular imports.
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'The request could not be processed. Please verify your input.';
    case 401:
      return 'Your session is invalid or has expired. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'A conflicting record already exists.';
    case 422:
      return 'The request could not be completed due to business or stock constraints.';
    case 500:
      return 'A server error occurred. Please try again later.';
    default:
      return `Request failed with status ${status}.`;
  }
}

function isFieldErrorMap(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every((v) => typeof v === 'string');
}

export function normalizeAxiosError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<Partial<BackendApiResponse<unknown>>>;

    if (axiosErr.code === 'ECONNABORTED') {
      return new ApiError({
        status: null,
        message: 'Request timed out. Please check your connection and try again.',
        isTimeout: true,
        originalError: error,
      });
    }

    if (!axiosErr.response) {
      return new ApiError({
        status: null,
        message: 'Unable to reach the ShopKart server. Please verify the backend is running.',
        isNetworkError: true,
        originalError: error,
      });
    }

    const { status, data } = axiosErr.response;
    const backendMessage =
      data && typeof data.message === 'string' && data.message.trim().length > 0
        ? data.message.trim()
        : defaultMessageForStatus(status);

    const fieldErrors =
      status === 400 && data && isFieldErrorMap(data.data) ? data.data : undefined;

    return new ApiError({
      status,
      message: backendMessage,
      fieldErrors,
      originalError: error,
    });
  }

  return new ApiError({
    status: null,
    message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    originalError: error,
  });
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAuthToken();
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
    return config;
  },
  (error) => Promise.reject(normalizeAxiosError(error))
);

apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: unknown) => {
    const normalized = normalizeAxiosError(error);
    if (normalized.status === 401 && unauthorizedHandler && axios.isAxiosError(error)) {
      const requestUrl = error.config?.url ?? '';
      const isAuthCredentialAttempt =
        requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');
      if (!isAuthCredentialAttempt) {
        unauthorizedHandler();
      }
    }
    return Promise.reject(normalized);
  }
);

/**
 * Extracts `data` from a Spring Boot `ApiResponse<T>` envelope.
 */
export function unwrapApiResponse<T>(response: AxiosResponse<BackendApiResponse<T>>): T {
  const payload = response.data;
  if (!payload || typeof payload !== 'object' || !('success' in payload)) {
    throw new ApiError({
      status: response.status,
      message: 'Unexpected response format from ShopKart API.',
    });
  }
  if (!payload.success) {
    throw new ApiError({
      status: response.status,
      message: payload.message || 'Request failed.',
    });
  }
  return payload.data;
}

export async function apiGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.get<BackendApiResponse<T>>(url, config);
  return unwrapApiResponse(response);
}

export async function apiPost<T, B = unknown>(
  url: string,
  body?: B,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await apiClient.post<BackendApiResponse<T>>(url, body, config);
  return unwrapApiResponse(response);
}

export async function apiPut<T, B = unknown>(
  url: string,
  body?: B,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await apiClient.put<BackendApiResponse<T>>(url, body, config);
  return unwrapApiResponse(response);
}

export async function apiPatch<T, B = unknown>(
  url: string,
  body?: B,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await apiClient.patch<BackendApiResponse<T>>(url, body, config);
  return unwrapApiResponse(response);
}

export async function apiDelete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.delete<BackendApiResponse<T>>(url, config);
  return unwrapApiResponse(response);
}
