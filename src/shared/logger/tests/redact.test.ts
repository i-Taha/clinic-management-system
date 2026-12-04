import { afterEach, describe, expect, it } from 'vitest';
import { CaptureLogs, ConfigureLogging, GetLogger, REDACTED, RedactValue } from '..';

afterEach(() => CaptureLogs(null));

describe('log redaction (G-06)', () => {
  it('replaces sensitive keys with [REDACTED], recursively', () => {
    const result = RedactValue({
      password: 'CANARY-PASSWORD',
      nested: { sessionToken: 'CANARY-TOKEN', firstName: 'CANARY-NAME', ok: 'visible' },
      list: [{ email: 'canary@example.com', id: 7 }],
      // eslint-disable-next-line @typescript-eslint/naming-convention -- DB column name on purpose
      first_name_enc: 'v1.k1.x.y.z',
    }) as Record<string, unknown>;
    const text = JSON.stringify(result);
    expect(text).not.toMatch(/CANARY/);
    expect(text).not.toMatch(/canary@example/);
    expect(text).toContain('visible');
    expect(text).toContain(REDACTED);
    expect((result.first_name_enc as string) === REDACTED).toBe(true);
  });

  it('does not leak canaries through the logger output (TC-SEC-008)', () => {
    const lines: string[] = [];
    CaptureLogs(lines);
    ConfigureLogging({ level: 'debug', toConsole: false });
    GetLogger('test').Info('login attempt', {
      requestId: 'r1',
      password: 'CANARY-PW',
      birthDate: '1980-01-01',
      userId: 'u1',
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toContain('CANARY-PW');
    expect(lines[0]).not.toContain('1980-01-01');
    expect(lines[0]).toContain('"userId":"u1"');
  });

  it('handles circular structures and errors without throwing', () => {
    const circular: Record<string, unknown> = { name: 'x' };
    circular.self = circular;
    expect(() => RedactValue(circular)).not.toThrow();
    expect(RedactValue(new Error('boom'))).toEqual({ name: 'Error', message: 'boom' });
  });
});
