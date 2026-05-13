import { API_BASE_URL } from './constants';

interface RequestOptions extends Omit<RequestInit, 'body'> {
  params?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
}

let accessToken: string | null = null;
let refreshToken: string | null = null;
let refreshPromise: Promise<void> | null = null;

export function setTokens(access: string, refresh: string) {
  accessToken = access;
  refreshToken = refresh;
  try {
    localStorage.setItem('accessToken', access);
    localStorage.setItem('refreshToken', refresh);
  } catch {
    // localStorage is not available in SSR environments
  }
}

export function clearTokens() {
  accessToken = null;
  refreshToken = null;
  try {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  } catch {
    // localStorage is not available in SSR environments
  }
}

export function loadTokens() {
  try {
    accessToken = localStorage.getItem('accessToken');
    refreshToken = localStorage.getItem('refreshToken');
  } catch {
    // localStorage is not available in SSR environments
  }
}

export function getAccessToken() {
  return accessToken;
}

async function doRefresh(): Promise<void> {
  if (!refreshToken) {
    clearTokens();
    throw new ApiError(401, 'No refresh token', 'Unauthorized', '');
  }

  const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

  if (!res.ok) {
    clearTokens();
    throw new ApiError(401, 'Session expired', 'Unauthorized', '');
  }

  const json = await res.json();
  const tokenPayload = json?.data ?? json;
  const nextAccessToken = tokenPayload?.accessToken;
  const nextRefreshToken = tokenPayload?.refreshToken;

  if (typeof nextAccessToken !== 'string' || typeof nextRefreshToken !== 'string') {
    clearTokens();
    throw new ApiError(401, 'Invalid refresh response', 'Unauthorized', '/auth/refresh');
  }

  setTokens(nextAccessToken, nextRefreshToken);
}

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public override message: string,
    public error: string,
    public path: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const { params, body, headers: extraHeaders, ...rest } = options;

  let url = `${API_BASE_URL}${path}`;
  if (params) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) search.set(key, String(value));
    }
    const qs = search.toString();
    if (qs) url += `?${qs}`;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extraHeaders as Record<string, string>),
  };
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  let res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    ...rest,
  });

  // Auto-refresh on 401
  if (res.status === 401 && refreshToken) {
    if (!refreshPromise) {
      refreshPromise = doRefresh().finally(() => {
        refreshPromise = null;
      });
    }
    await refreshPromise;

    // Retry with new token
    headers['Authorization'] = `Bearer ${accessToken}`;
    res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      ...rest,
    });
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const json = await res.json();

  if (!res.ok) {
    throw new ApiError(
      json.statusCode ?? res.status,
      json.message ?? 'Request failed',
      json.error ?? 'Error',
      json.path ?? path,
    );
  }

  return json;
}

async function uploadFile<T>(
  path: string,
  file: File,
  extraFields?: Record<string, string>,
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  const formData = new FormData();
  formData.append('file', file);
  if (extraFields) {
    for (const [key, value] of Object.entries(extraFields)) {
      formData.append(key, value);
    }
  }

  const headers: Record<string, string> = {};
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: formData,
  });

  const json = await res.json();
  if (!res.ok) {
    throw new ApiError(
      json.statusCode ?? res.status,
      json.message ?? 'Upload failed',
      json.error ?? 'Error',
      json.path ?? path,
    );
  }
  return json;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PUT', path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', path, { ...options, body }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>('DELETE', path, options),
  upload: <T>(path: string, file: File, extraFields?: Record<string, string>) =>
    uploadFile<T>(path, file, extraFields),
};
