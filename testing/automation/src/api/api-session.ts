import { request, type APIRequestContext } from '@playwright/test';
import { DataProvider } from '../data/DataProvider';
import type { UserData } from '../data/data-schema';

export interface ApiResult<T = unknown> {
  status: number;
  ok: boolean;
  data: T;
  errorCode: string | null;
  errorMessage: string | null;
  raw: unknown;
}

interface Envelope {
  data?: unknown;
  error?: { code?: string; message?: string } | null;
}

/**
 * Documented API helper (testing/automation/README.md): a signed-in REST session used ONLY to prepare test data
 * quickly (patients, visits, stock ...). The behaviour under test is always verified through the UI.
 */
export class ApiSession {
  private constructor(
    private readonly context: APIRequestContext,
    private csrfToken: string,
    private readonly apiBase: string,
  ) {}

  static async SignIn(user: UserData): Promise<ApiSession> {
    const environment = DataProvider.Instance().GetEnvironment();
    const baseURL = process.env.UI_BASE_URL ?? environment.baseUrl;
    const context = await request.newContext({ baseURL });
    const session = new ApiSession(context, '', environment.apiBase);
    const result = await session.Post<{ csrfToken: string }>('/auth/login', {
      username: user.username,
      password: user.password,
    });
    if (!result.ok) throw new Error(`API sign-in failed for ${user.username}: ${result.status} ${result.errorMessage}`);
    session.csrfToken = result.data.csrfToken;
    return session;
  }

  private async Send<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH', path: string, body?: unknown): Promise<ApiResult<T>> {
    const headers: Record<string, string> = {};
    if (method !== 'GET' && this.csrfToken) headers['X-CSRF-Token'] = this.csrfToken;
    const response = await this.context.fetch(`${this.apiBase}${path}`, {
      method,
      headers,
      data: body,
    });
    const text = await response.text();
    let parsed: Envelope;
    try {
      parsed = JSON.parse(text) as Envelope;
    } catch {
      parsed = {};
    }
    return {
      status: response.status(),
      ok: response.ok(),
      data: parsed.data as T,
      errorCode: parsed.error?.code ?? null,
      errorMessage: parsed.error?.message ?? null,
      raw: parsed,
    };
  }

  Get<T = unknown>(path: string): Promise<ApiResult<T>> {
    return this.Send<T>('GET', path);
  }

  Post<T = unknown>(path: string, body?: unknown): Promise<ApiResult<T>> {
    return this.Send<T>('POST', path, body ?? {});
  }

  Put<T = unknown>(path: string, body?: unknown): Promise<ApiResult<T>> {
    return this.Send<T>('PUT', path, body ?? {});
  }

  Patch<T = unknown>(path: string, body?: unknown): Promise<ApiResult<T>> {
    return this.Send<T>('PATCH', path, body ?? {});
  }

  /** Ends the server session (the app keeps at most 3 per user) and frees the HTTP context. */
  async Dispose(): Promise<void> {
    try {
      await this.Send('POST', '/auth/logout');
    } catch {
      /* already signed out */
    }
    await this.context.dispose();
  }
}
