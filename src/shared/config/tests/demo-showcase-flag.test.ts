import { describe, expect, it } from 'vitest';
import { LoadConfig } from '../config-loader';

function Load(env: Record<string, string>) {
  return LoadConfig({ appRoot: process.cwd(), env: { NODE_ENV: 'test', ...env }, skipEnvFile: true });
}

describe('DEMO_SHOWCASE_ENABLED (CHG-014)', () => {
  it('is off by default and for unrecognised values', () => {
    expect(Load({}).demoShowcaseEnabled).toBe(false);
    expect(Load({ DEMO_SHOWCASE_ENABLED: 'maybe' }).demoShowcaseEnabled).toBe(false);
  });

  it('turns on only for an explicit true value', () => {
    expect(Load({ DEMO_SHOWCASE_ENABLED: 'true' }).demoShowcaseEnabled).toBe(true);
    expect(Load({ DEMO_SHOWCASE_ENABLED: '1' }).demoShowcaseEnabled).toBe(true);
  });
});
