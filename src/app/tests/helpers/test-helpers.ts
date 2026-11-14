import type { Express } from 'express';
import request from 'supertest';
import { LoadConfig, type AppConfig } from '../../../shared/config';
import type { AuditEventInput, SessionContext, SessionResolverPort } from '../../../shared/contracts';
import { DeriveKeys } from '../../../shared/crypto';
import { HashCsrfToken } from '../../../shared/http';
import { CaptureLogs, ConfigureLogging } from '../../../shared/logger';
import { BuildApplication, type Application, type BuildOptions } from '../../bootstrap';

export const TEST_PORT = 4173;
export const TEST_TOKEN = 'test-session-token';
export const TEST_CSRF = 'test-csrf-token';

ConfigureLogging({ level: 'error', toConsole: false });
CaptureLogs([]);

export function CreateTestConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return LoadConfig({
    appRoot: process.cwd(),
    env: { NODE_ENV: 'test' },
    skipEnvFile: true,
    overrides: { dbPath: ':memory:', port: TEST_PORT, uiDir: process.cwd(), ...overrides },
  });
}

export function CreateSession(
  permissions: string[],
  overrides: Partial<SessionContext> = {},
): SessionContext {
  return {
    sessionId: 's1',
    userId: 'u1',
    username: 'tester',
    displayName: 'Test User',
    roleId: 'admin',
    permissions,
    csrfTokenHash: HashCsrfToken(TEST_CSRF),
    mustChangePassword: false,
    idleTimeoutSeconds: 900,
    ...overrides,
  };
}

/** Session resolver that recognises ONE token and returns the given session. */
export function CreateFakeResolver(session: SessionContext): SessionResolverPort {
  return {
    ResolveSession: (token) => (token === TEST_TOKEN ? { kind: 'valid', session } : { kind: 'none' }),
  };
}

export function BuildTestApplication(options: Partial<BuildOptions> = {}): Application {
  return BuildApplication({
    config: CreateTestConfig(),
    keys: DeriveKeys(Buffer.alloc(32, 9)),
    ...options,
  });
}

export function Agent(app: Express): {
  get: (path: string) => request.Test;
  post: (path: string) => request.Test;
} {
  const base = request(app);
  const withHost = (test: request.Test): request.Test => test.set('Host', `127.0.0.1:${TEST_PORT}`);
  return {
    get: (path) => withHost(base.get(path)),
    post: (path) => withHost(base.post(path)),
  };
}

export const authCookie = `cms_session=${TEST_TOKEN}`;

export type RecordedAudit = AuditEventInput[];
