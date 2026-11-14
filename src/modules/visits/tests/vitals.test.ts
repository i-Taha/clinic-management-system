import { beforeEach, describe, expect, it } from 'vitest';
import { Call, DataOf, StartWalkIn } from './api-helpers';
import { ActionsOf, Count, CreateHarness, type Harness } from './test-harness';
import { DEFAULT_VITAL_LIMITS } from '../service/vitals-limits';

let harness: Harness;
let visitId: string;

beforeEach(async () => {
  harness = CreateHarness();
  visitId = await StartWalkIn(harness);
});

const Post = (body: object, role = 'nurse') => Call(harness, 'post', `/visits/${visitId}/vitals`, role, body);

describe('US-VIS-001 vitals (G-11, placeholder limits)', () => {
  it('records a plausible set of vitals as a nurse and audits it (TC-VIS-001)', async () => {
    const response = await Post({ systolicMmhg: 120, diastolicMmhg: 80, heartRateBpm: 72, temperatureCx10: 368, spo2Pct: 98, weightG: 70_000, heightMm: 1720 });
    expect(response.status).toBe(201);
    expect(DataOf<{ systolicMmhg: number; recordedBy: string }>(response)).toMatchObject({ systolicMmhg: 120, recordedBy: 'user-nurse' });
    expect(ActionsOf(harness)).toContain('vitals.recorded');
  });

  it.each([
    ['temperatureCx10', 300, 430],
    ['heartRateBpm', 20, 250],
    ['spo2Pct', 50, 100],
    ['systolicMmhg', 40, 300],
    ['respiratoryRate', 4, 80],
  ] as const)('%s: both limits are accepted and one unit beyond is rejected with the allowed range (TC-VIS-002)', async (field, min, max) => {
    expect((await Post({ [field]: min })).status).toBe(201);
    expect((await Post({ [field]: max })).status).toBe(201);
    const below = await Post({ [field]: min - 1 });
    const above = await Post({ [field]: max + 1 });
    for (const rejected of [below, above]) {
      expect(rejected.status).toBe(400);
      expect(rejected.body.error?.fieldErrors?.[field]?.[0]).toContain(`between ${min} and ${max}`);
    }
    expect(Count(harness, 'visit_vitals')).toBe(2);
  });

  it('the shared test data boundaries hold: 30.0 and 43.0 C accepted, 29.9 and 43.1 rejected', async () => {
    expect((await Post({ temperatureCx10: 300 })).status).toBe(201);
    expect((await Post({ temperatureCx10: 430 })).status).toBe(201);
    expect((await Post({ temperatureCx10: 299 })).status).toBe(400);
    expect((await Post({ temperatureCx10: 431 })).status).toBe(400);
  });

  it('rejects non-numeric and fractional values (TC-VIS-003)', async () => {
    const letters = await Post({ heartRateBpm: 'fast' });
    expect(letters.status).toBe(400);
    expect(letters.body.error?.fieldErrors?.heartRateBpm).toBeDefined();
    expect((await Post({ heartRateBpm: 72.5 })).status).toBe(400);
  });

  it('rejects an empty request, unknown fields and several bad values at once', async () => {
    expect((await Post({})).body.error?.fieldErrors?._).toEqual(['enter at least one vital sign']);
    expect((await Post({ bloodSugar: 5 })).status).toBe(400);
    const many = await Post({ heartRateBpm: 5, spo2Pct: 101 });
    expect(Object.keys(many.body.error?.fieldErrors ?? {}).sort()).toEqual(['heartRateBpm', 'spo2Pct']);
  });

  it('limits are configurable through settings and clamped to the database bounds', async () => {
    harness.settings.set('visits.vitals.heartRateBpm.max', 180);
    expect((await Post({ heartRateBpm: 180 })).status).toBe(201);
    expect((await Post({ heartRateBpm: 181 })).status).toBe(400);
    harness.settings.set('visits.vitals.heartRateBpm.max', 9999);
    expect((await Post({ heartRateBpm: 250 })).status).toBe(201);
    expect((await Post({ heartRateBpm: 251 })).status).toBe(400);
  });

  it('an inconsistent configured range (min above max) falls back to the placeholder defaults', async () => {
    harness.settings.set('visits.vitals.spo2Pct.min', 99);
    harness.settings.set('visits.vitals.spo2Pct.max', 60);
    const detail = await Call(harness, 'get', `/visits/${visitId}`, 'nurse');
    expect(DataOf<{ vitalsLimits: typeof DEFAULT_VITAL_LIMITS }>(detail).vitalsLimits.spo2Pct).toMatchObject({ min: 50, max: 100 });
  });

  it('a failing settings port falls back to the defaults instead of failing', async () => {
    harness.ctx.ports.settings.GetSettingOr = () => {
      throw new Error('SET down');
    };
    expect((await Post({ heartRateBpm: 72 })).status).toBe(201);
  });

  it('the visit detail labels the limits as provisional placeholders', async () => {
    const detail = DataOf<{ vitalsLimitsProvisional: boolean }>(await Call(harness, 'get', `/visits/${visitId}`, 'doctor'));
    expect(detail.vitalsLimitsProvisional).toBe(true);
  });

  it('cannot record vitals on a completed visit or an unknown visit', async () => {
    harness.db.prepare("UPDATE visits SET status = 'completed', ended_at = started_at WHERE id = ?").run(visitId);
    expect((await Post({ heartRateBpm: 72 })).status).toBe(409);
    expect((await Call(harness, 'post', '/visits/nope/vitals', 'nurse', { heartRateBpm: 72 })).status).toBe(404);
  });

  it('a nurse is denied clinical notes while vitals still work (AC-VIS-003-2)', async () => {
    expect((await Post({ heartRateBpm: 72 })).status).toBe(201);
    expect((await Call(harness, 'post', `/visits/${visitId}/notes`, 'nurse', { body: 'x' })).status).toBe(403);
  });
});
