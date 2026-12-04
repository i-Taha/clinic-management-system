import { describe, expect, it } from 'vitest';
import * as publicApi from '../index';
import manifestJson from '../module.manifest.json';
import { CreateHarness } from './helpers/audit-test-kit';

describe('AUD public interface (index.ts)', () => {
  it('exports manifest, CreateModule and the reusable verify helpers only (TC-ISO-004)', () => {
    expect(Object.keys(publicApi).sort()).toEqual(['CreateModule', 'HeadHash', 'VerifyChain', 'manifest']);
  });

  it('manifest declares the three permissions, the event and the prefix', () => {
    expect(publicApi.manifest.code).toBe('AUD');
    expect(publicApi.manifest.core).toBe(true);
    expect(manifestJson.permissions).toEqual(['audit.read', 'audit.verify', 'audit.export']);
    expect(manifestJson.eventsEmitted).toEqual(['AuditIntegrityFailed']);
    expect(manifestJson.apiPrefixes).toEqual(['/audit']);
  });

  it('CreateModule provides the audit port, a router and no subscriptions', () => {
    const module = CreateHarness().module;
    expect(module.code).toBe('AUD');
    expect(typeof module.provides?.audit?.Record).toBe('function');
    expect(module.router).toBeDefined();
    expect(module.subscriptions).toBeUndefined();
  });

  it('only GET routes are registered', () => {
    const stack = (
      CreateHarness().module.router as unknown as { stack: Array<{ route?: { methods: object } }> }
    ).stack;
    const methods = stack.flatMap((layer) => Object.keys(layer.route?.methods ?? {}));
    expect(new Set(methods)).toEqual(new Set(['get']));
  });

  it('a real caller transaction handle works through the port', () => {
    const harness = CreateHarness();
    harness.ctx.WithTransaction((tx) =>
      harness.module.provides?.audit?.Record(
        { action: 'patient.read', outcome: 'success', entityId: 'p1' },
        tx,
      ),
    );
    expect(harness.db.prepare('SELECT COUNT(*) AS n FROM audit_log').get()).toEqual({ n: 1 });
  });
});
