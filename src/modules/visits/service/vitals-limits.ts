import type { ModuleContext } from '../../../shared/module-api';
import type { VitalLimit, VitalLimits, VitalName } from '../types/visit-types';

/**
 * PLACEHOLDER plausibility limits (CQ-020 / BR-VIS-02 are OPEN). These are data-entry sanity checks that catch typos
 * (e.g. a misplaced decimal); they are NOT clinical reference ranges and must never be shown as clinical guidance.
 * Defaults equal the hard bounds of the CHECK constraints in database/migrations/VIS/001-init.sql, except where the
 * shared test data (testing/automation/testdata/data.json) narrows temperature (30.0 to 43.0 C).
 * A clinician-approved set replaces them through settings `visits.vitals.<name>.min` / `.max` (never code changes).
 */
export const DEFAULT_VITAL_LIMITS: VitalLimits = {
  systolicMmhg: { min: 40, max: 300, unit: 'mmHg', label: 'Systolic blood pressure' },
  diastolicMmhg: { min: 20, max: 200, unit: 'mmHg', label: 'Diastolic blood pressure' },
  heartRateBpm: { min: 20, max: 250, unit: 'bpm', label: 'Heart rate' },
  temperatureCx10: { min: 300, max: 430, unit: 'tenths of a degree C', label: 'Temperature' },
  respiratoryRate: { min: 4, max: 80, unit: 'breaths/min', label: 'Respiratory rate' },
  spo2Pct: { min: 50, max: 100, unit: '%', label: 'Oxygen saturation' },
  weightG: { min: 300, max: 500_000, unit: 'g', label: 'Weight' },
  heightMm: { min: 300, max: 2_500, unit: 'mm', label: 'Height' },
};

/** Absolute bounds enforced by the database CHECK constraints; configured limits are clamped into them. */
export const HARD_VITAL_BOUNDS: Record<VitalName, { min: number; max: number }> = {
  systolicMmhg: { min: 40, max: 300 },
  diastolicMmhg: { min: 20, max: 200 },
  heartRateBpm: { min: 20, max: 250 },
  temperatureCx10: { min: 250, max: 450 },
  respiratoryRate: { min: 4, max: 80 },
  spo2Pct: { min: 50, max: 100 },
  weightG: { min: 300, max: 500_000 },
  heightMm: { min: 300, max: 2_500 },
};

export const VITAL_NAMES = Object.keys(DEFAULT_VITAL_LIMITS) as VitalName[];

function ReadBound(ctx: ModuleContext, key: string, fallback: number, hard: { min: number; max: number }): number {
  try {
    const value = ctx.ports.settings.GetSettingOr<number>(key, fallback);
    if (typeof value === 'number' && Number.isInteger(value)) return Math.min(hard.max, Math.max(hard.min, value));
  } catch (error) {
    ctx.logger.Warn('visits: settings unavailable, using placeholder vitals limits', {
      error: error instanceof Error ? error.message : 'unknown',
    });
  }
  return fallback;
}

/** Effective limits: configured values (clamped to the DB bounds) or the placeholder defaults. */
export function ReadVitalLimits(ctx: ModuleContext): VitalLimits {
  const limits = {} as VitalLimits;
  for (const name of VITAL_NAMES) {
    const base = DEFAULT_VITAL_LIMITS[name];
    const hard = HARD_VITAL_BOUNDS[name];
    let min = ReadBound(ctx, `visits.vitals.${name}.min`, base.min, hard);
    let max = ReadBound(ctx, `visits.vitals.${name}.max`, base.max, hard);
    if (min > max) {
      min = base.min;
      max = base.max;
    }
    const limit: VitalLimit = { ...base, min, max };
    limits[name] = limit;
  }
  return limits;
}

/** Human-readable allowed range, e.g. "between 300 and 430 (tenths of a degree C)". */
export function DescribeRange(limit: VitalLimit): string {
  return `${limit.label} must be between ${limit.min} and ${limit.max} ${limit.unit} (placeholder plausibility limit, configurable)`;
}
