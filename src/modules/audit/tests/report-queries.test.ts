import { describe, expect, it } from 'vitest';
import type { ReportQueryPort } from '../../../shared/contracts';
import { RegisterReportQueries } from '../reports/report-queries';
import { CreateHarness, type AuditHarness } from './helpers/audit-test-kit';

function Setup(): { harness: AuditHarness; Summary: () => unknown } {
  const harness = CreateHarness();
  const ports = new Map<string, ReportQueryPort>();
  RegisterReportQueries({
    db: harness.db,
    reports: { Register: (port) => void ports.set(port.name, port), List: () => [], Find: () => undefined },
  });
  return { harness, Summary: () => ports.get('audit.integritySummary')?.Execute({}) };
}

function Record(harness: AuditHarness, action: string, outcome: 'success' | 'failure', breakGlassId?: string): void {
  harness.clock.Advance(1000);
  harness.module.provides?.audit?.Record({ action, outcome, summary: 'checked=3', breakGlassId });
}

describe('AUD report query audit.integritySummary', () => {
  it('reports an unverified empty chain as ok with no timestamp', () => {
    const { Summary } = Setup();
    expect(Summary()).toEqual({ chainOk: true, lastVerifiedAt: null, openBreakGlassReviews: 0 });
  });

  it('follows the latest full verification', () => {
    const { harness, Summary } = Setup();
    Record(harness, 'audit.verify', 'success');
    expect(Summary()).toMatchObject({ chainOk: true, lastVerifiedAt: expect.any(String) });
    Record(harness, 'audit.verify', 'failure');
    expect(Summary()).toMatchObject({ chainOk: false });
    Record(harness, 'audit.verify', 'success');
    expect(Summary()).toMatchObject({ chainOk: true });
  });

  it('ignores range verifications for the chain state', () => {
    const { harness, Summary } = Setup();
    Record(harness, 'audit.verify', 'success');
    Record(harness, 'audit.verify.range', 'failure');
    expect(Summary()).toMatchObject({ chainOk: true });
  });

  it('counts break-glass starts that have no review yet', () => {
    const { harness, Summary } = Setup();
    Record(harness, 'breakglass.started', 'success', 'bg-1');
    Record(harness, 'breakglass.started', 'success', 'bg-2');
    Record(harness, 'breakglass.ended', 'success', 'bg-1');
    expect(Summary()).toMatchObject({ openBreakGlassReviews: 2 });
    Record(harness, 'breakglass.reviewed', 'success', 'bg-1');
    expect(Summary()).toMatchObject({ openBreakGlassReviews: 1 });
  });

  it('is a no-op when the context has no registry', () => {
    const harness = CreateHarness();
    expect(() => RegisterReportQueries({ db: harness.db } as never)).not.toThrow();
  });
});
