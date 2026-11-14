/** Browser API client: same-origin fetch, JSON envelope handling, CSRF header on state-changing calls. */
const API_BASE = '/api/v1';

export interface ApiErrorBody {
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface Envelope<T> {
  success: boolean;
  data: T | null;
  error: ApiErrorBody | null;
  meta?: { total?: number; hasMore?: boolean; page?: number; pageSize?: number; requestId?: string };
}

let csrfToken = '';
let unauthenticatedHandler: (() => void) | null = null;

export function SetCsrfToken(token: string): void {
  csrfToken = token;
}

/** Called when any API call returns 401 (session expired/revoked) so the shell can sign the user out. */
export function SetUnauthenticatedHandler(handler: (() => void) | null): void {
  unauthenticatedHandler = handler;
}

export interface ApiResult<T> {
  data: T;
  meta: NonNullable<Envelope<T>['meta']>;
}

export async function ApiRequest<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the clinic application. Is it still running?');
  }

  let envelope: Envelope<T> | null = null;
  try {
    envelope = (await response.json()) as Envelope<T>;
  } catch {
    // non-JSON response
  }

  if (!response.ok || !envelope || !envelope.success) {
    if (response.status === 401 && path !== '/auth/login') unauthenticatedHandler?.();
    const error = envelope?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'HTTP_ERROR',
      error?.message ?? `Request failed (${response.status})`,
      error?.fieldErrors,
    );
  }
  return { data: envelope.data as T, meta: envelope.meta ?? {} };
}

export const api = {
  Get: <T>(path: string) => ApiRequest<T>('GET', path),
  Post: <T>(path: string, body?: unknown) => ApiRequest<T>('POST', path, body ?? {}),
  Put: <T>(path: string, body?: unknown) => ApiRequest<T>('PUT', path, body ?? {}),
  Patch: <T>(path: string, body?: unknown) => ApiRequest<T>('PATCH', path, body ?? {}),
  Delete: <T>(path: string) => ApiRequest<T>('DELETE', path),
};
