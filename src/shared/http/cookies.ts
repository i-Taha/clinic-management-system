export const SESSION_COOKIE_NAME = 'cms_session';

/** Parses a Cookie header into a map. Values are URL-decoded; malformed pairs are ignored. */
export function ParseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const separatorIndex = part.indexOf('=');
    if (separatorIndex <= 0) continue;
    const name = part.slice(0, separatorIndex).trim();
    const raw = part.slice(separatorIndex + 1).trim();
    try {
      result[name] = decodeURIComponent(raw);
    } catch {
      // ignore malformed cookie value
    }
  }
  return result;
}

export interface SessionCookieOptions {
  maxAgeSeconds?: number;
}

/** Builds the Set-Cookie value for the session cookie: HttpOnly; SameSite=Strict; Path=/ (security-design 5). */
export function BuildSessionCookie(token: string, options: SessionCookieOptions = {}): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
  ];
  if (options.maxAgeSeconds !== undefined) parts.push(`Max-Age=${options.maxAgeSeconds}`);
  return parts.join('; ');
}

export function BuildClearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}
