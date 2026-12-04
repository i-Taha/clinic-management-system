import { request, type APIRequestContext, type APIResponse } from '@playwright/test';
import { DataProvider } from '../data/DataProvider';
import type { UserData } from '../data/data-schema';

export interface RawSession {
  context: APIRequestContext;
  csrfToken: string;
  loginResponse: APIResponse;
  /** The raw Set-Cookie header of the login response. */
  setCookie: string;
}

/**
 * Low-level HTTP access for SECURITY checks (headers, cookies, CSRF, error bodies). Unlike ApiSession it never adds the
 * CSRF header for you and exposes the raw responses. It is not used to prepare data.
 */
export class RawHttp {
  static BaseUrl(): string {
    return process.env.UI_BASE_URL ?? DataProvider.Instance().GetEnvironment().baseUrl;
  }

  static ApiBase(): string {
    return DataProvider.Instance().GetEnvironment().apiBase;
  }

  static async Anonymous(extraHeaders: Record<string, string> = {}): Promise<APIRequestContext> {
    return request.newContext({ baseURL: RawHttp.BaseUrl(), extraHTTPHeaders: extraHeaders });
  }

  static async LoginAs(user: Pick<UserData, 'username' | 'password'>, extraHeaders: Record<string, string> = {}): Promise<RawSession> {
    const context = await RawHttp.Anonymous(extraHeaders);
    const loginResponse = await context.post(`${RawHttp.ApiBase()}/auth/login`, {
      data: { username: user.username, password: user.password },
    });
    const body = (await loginResponse.json()) as { data?: { csrfToken?: string } };
    return {
      context,
      csrfToken: body.data?.csrfToken ?? '',
      loginResponse,
      setCookie: loginResponse.headers()['set-cookie'] ?? '',
    };
  }

  /** Ends the server session (max. 3 per user) and frees the context. */
  static async Close(session: RawSession): Promise<void> {
    try {
      await session.context.post(`${RawHttp.ApiBase()}/auth/logout`, { headers: { 'X-CSRF-Token': session.csrfToken } });
    } catch {
      /* already signed out */
    }
    await session.context.dispose();
  }
}
