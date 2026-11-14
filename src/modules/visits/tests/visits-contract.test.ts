import { describe, expect, it } from 'vitest';
import * as visits from '..';
import { CreateHarness } from './test-harness';

describe('VIS public interface contract (component-design M4)', () => {
  it('exports exactly the documented functions plus CreateModule and manifest', () => {
    expect(Object.keys(visits).sort()).toEqual(
      ['CreateModule', 'GetVisit', 'GetVisitSummaryForBilling', 'IsVisitOpen', 'ListPatientVisits', 'manifest'].sort(),
    );
    expect(visits.manifest.code).toBe('VIS');
    expect(visits.manifest.eventsEmitted).toEqual(['VisitStarted', 'VisitCompleted', 'NoteSigned']);
    expect(visits.manifest.eventsConsumed).toEqual([]);
  });

  it('public functions throw before the module is initialised', () => {
    expect(() => visits.IsVisitOpen('x')).toThrow(/not initialized/);
  });

  it('declares the documented API prefixes and navigation entry', () => {
    expect(CreateHarness().module.code).toBe('VIS');
    expect(visits.manifest.apiPrefixes).toEqual(['/visits', '/icd10', '/notes', '/patients/*/visits']);
    expect(visits.manifest.ui.navItems[0]).toMatchObject({ path: '/visits', permission: 'visits.read' });
  });
});
