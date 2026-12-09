import { ApiErrorResponse, HealthCheckResponse } from '../types/api';

const DEFAULT_API_URL = 'http://localhost:3333/api';

function resolveBaseUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return DEFAULT_API_URL;
  }

  return trimmed.replace(/\/+$/, '');
}

export const API_BASE_URL = resolveBaseUrl(import.meta.env.VITE_API_URL);

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as { error?: unknown };
  if (typeof record.error !== 'object' || record.error === null) {
    return false;
  }

  const errorObj = record.error as { message?: unknown };
  return typeof errorObj.message === 'string';
}

function normalizePath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

export async function apiRequest<TResponse>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<TResponse> {
  const { method = 'GET', body, token, signal, headers = {} } = options;

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${normalizePath(path)}`, {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (response.status === 204) {
    return undefined as TResponse;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const hasJson = contentType.includes('application/json');
  const payload: unknown = hasJson ? await response.json() : null;

  if (!response.ok) {
    if (isApiErrorResponse(payload)) {
      throw new ApiError(
        payload.error.message,
        response.status,
        payload.error.code,
      );
    }

    throw new ApiError(
      `Erro na requisição HTTP (${response.status}).`,
      response.status,
    );
  }

  return payload as TResponse;
}

export const apiClient = {
  get<TResponse>(
    path: string,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<TResponse> {
    return apiRequest<TResponse>(path, { ...options, method: 'GET' });
  },

  post<TResponse>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<TResponse> {
    return apiRequest<TResponse>(path, { ...options, method: 'POST', body });
  },

  patch<TResponse>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<TResponse> {
    return apiRequest<TResponse>(path, { ...options, method: 'PATCH', body });
  },

  delete<TResponse>(
    path: string,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<TResponse> {
    return apiRequest<TResponse>(path, { ...options, method: 'DELETE' });
  },
};

export function checkApiHealth(
  signal?: AbortSignal,
): Promise<HealthCheckResponse> {
  return apiClient.get<HealthCheckResponse>('/health', { signal });
}
