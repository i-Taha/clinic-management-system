import { describe, expect, it } from 'vitest';
import { ConfigError, LoadConfig, ParseEnvText } from '..';

const appRoot = process.cwd();

describe('LoadConfig', () => {
  it('applies secure defaults (loopback host, port 4173, 15 min idle, 600k iterations in production)', () => {
    const config = LoadConfig({ appRoot, env: { NODE_ENV: 'production' }, skipEnvFile: true });
    expect(config.host).toBe('127.0.0.1');
    expect(config.port).toBe(4173);
    expect(config.sessionTimeoutMinutes).toBe(15);
    expect(config.pbkdf2Iterations).toBe(600_000);
    expect(config.forcePasswordChangeOnFirstLogin).toBe(false);
  });

  it('has sane overload-protection defaults and accepts overrides; invalid values are refused (PERF-05)', () => {
    const defaults = LoadConfig({ appRoot, env: { NODE_ENV: 'production' }, skipEnvFile: true });
    expect([defaults.maxConcurrentRequests, defaults.maxEventLoopLagMs, defaults.overloadRetryAfterSeconds]).toEqual([64, 1500, 2]);
    const custom = LoadConfig({
      appRoot,
      env: { NODE_ENV: 'production', MAX_CONCURRENT_REQUESTS: '0', MAX_EVENT_LOOP_LAG_MS: '500', OVERLOAD_RETRY_AFTER_SECONDS: '5' },
      skipEnvFile: true,
    });
    expect([custom.maxConcurrentRequests, custom.maxEventLoopLagMs, custom.overloadRetryAfterSeconds]).toEqual([0, 500, 5]);
    expect(() =>
      LoadConfig({ appRoot, env: { NODE_ENV: 'production', OVERLOAD_RETRY_AFTER_SECONDS: '0' }, skipEnvFile: true }),
    ).toThrow(ConfigError);
  });

  it('refuses a non-loopback host (G-16) (TC-SEC-007)', () => {
    expect(() =>
      LoadConfig({ appRoot, env: { NODE_ENV: 'production', HOST: '0.0.0.0' }, skipEnvFile: true }),
    ).toThrow(ConfigError);
  });

  it('refuses low PBKDF2 iterations outside the test environment (ADR-005)', () => {
    expect(() =>
      LoadConfig({ appRoot, env: { NODE_ENV: 'production', PBKDF2_ITERATIONS: '1000' }, skipEnvFile: true }),
    ).toThrow(/at least 600000/);
  });

  it('allows low iterations in the test environment only', () => {
    const config = LoadConfig({
      appRoot,
      env: { NODE_ENV: 'test', PBKDF2_ITERATIONS: '1000' },
      skipEnvFile: true,
    });
    expect(config.pbkdf2Iterations).toBe(1000);
  });

  it('rejects invalid numbers with a clear message', () => {
    expect(() => LoadConfig({ appRoot, env: { NODE_ENV: 'test', PORT: 'abc' }, skipEnvFile: true })).toThrow(
      /Invalid configuration/,
    );
  });

  it('explicit overrides win over environment values', () => {
    const config = LoadConfig({
      appRoot,
      env: { NODE_ENV: 'test', PORT: '5000' },
      skipEnvFile: true,
      overrides: { port: 5555 },
    });
    expect(config.port).toBe(5555);
  });
});

describe('ParseEnvText', () => {
  it('parses KEY=VALUE, ignores comments and strips quotes', () => {
    const parsed = ParseEnvText('# comment\nPORT=4000\nNAME="clinic app"\nEMPTY=\n\nBAD LINE');
    expect(parsed).toEqual({ PORT: '4000', NAME: 'clinic app', EMPTY: '' });
  });
});
