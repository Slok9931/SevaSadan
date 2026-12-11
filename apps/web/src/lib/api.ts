import { authSessionResponseSchema } from '@sevasadan/shared';
import type { z } from 'zod';
import { useAuthStore } from './auth-store';

const API_BASE = '/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Send the access token and sign in again silently if it has expired. */
  auth?: boolean;
  /** Marks the request as coming from this site. Required by cookie-based endpoints. */
  csrf?: boolean;
}

function send(path: string, { method = 'GET', body, csrf }: RequestOptions, token: string | null) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (csrf) headers['X-Requested-With'] = 'sevasadan';
  return fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
  });
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const payload = (await response.json()) as {
      error?: { message?: string; code?: string; details?: unknown };
    };
    return new ApiError(
      response.status,
      payload.error?.message ?? `Request failed with status ${response.status}`,
      payload.error?.code,
      payload.error?.details,
    );
  } catch {
    return new ApiError(response.status, `Request failed with status ${response.status}`);
  }
}

let refreshInFlight: Promise<boolean> | null = null;

async function runRefresh(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json', 'X-Requested-With': 'sevasadan' },
    });
    if (!response.ok) {
      useAuthStore.getState().clear();
      return false;
    }
    useAuthStore.getState().setSession(authSessionResponseSchema.parse(await response.json()).data);
    return true;
  } catch {
    // The server could not be reached. Keep the current state and let the caller retry later.
    return false;
  }
}

/** Exchanges the refresh cookie for a new session. Simultaneous calls share one request. */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= runRefresh().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function execute(path: string, options: RequestOptions): Promise<Response> {
  const token = options.auth ? useAuthStore.getState().accessToken : null;
  let response = await send(path, options, token);
  if (response.status === 401 && options.auth && (await refreshSession())) {
    response = await send(path, options, useAuthStore.getState().accessToken);
  }
  if (!response.ok) throw await toApiError(response);
  return response;
}

/** Request whose JSON response is validated against a shared Zod schema. */
export async function apiRequest<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  options: RequestOptions = {},
): Promise<z.infer<TSchema>> {
  const response = await execute(path, options);
  return schema.parse(await response.json());
}

/** Request that returns no body (for example DELETE or logout). */
export async function apiRequestVoid(path: string, options: RequestOptions = {}): Promise<void> {
  await execute(path, options);
}

/** Request that returns a file, for example the donations spreadsheet. */
export async function apiRequestBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  return (await execute(path, options)).blob();
}

export const apiGet = <TSchema extends z.ZodType>(path: string, schema: TSchema) =>
  apiRequest(path, schema);
