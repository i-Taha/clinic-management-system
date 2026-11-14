import type { ModuleContext } from '../../../shared/module-api';

export const MAX_DURATION_KEY = 'rx.maxDurationDays';
export const LAB_TESTS_KEY = 'rx.labTests';
export const LAB_NUMERIC_MAX_KEY = 'rx.labNumericMax';

/**
 * Source: testing/automation/testdata/data.json `labTests` (names only, no ranges). Placeholder list until the clinic
 * configures `rx.labTests` (JSON array of names) in Settings (G-12: no invented medical content).
 */
export const DEFAULT_LAB_TESTS: readonly string[] = ['Fasting blood glucose', 'Hemoglobin'];

/** Source: data.json `boundaries.labValue` (0..100000), a data-quality bound for plain numeric results, not a clinical range. */
export const DEFAULT_LAB_NUMERIC_MAX = 100_000;

function Safe<T extends string | number | boolean>(ctx: ModuleContext, key: string, fallback: T): T {
  try {
    return ctx.ports.settings.GetSettingOr<T>(key, fallback);
  } catch (error) {
    ctx.logger.Warn('rx: settings unavailable, using neutral default', {
      key,
      error: error instanceof Error ? error.message : 'unknown',
    });
    return fallback;
  }
}

/**
 * Maximum prescription duration in days (CQ-020 placeholder). Null = DISABLED: until a clinician approves a value from
 * a cited source only "whole number >= 1" applies (G-12).
 */
export function MaxDurationDays(ctx: ModuleContext): number | null {
  const value = Safe<number>(ctx, MAX_DURATION_KEY, 0);
  return Number.isInteger(value) && value >= 1 ? value : null;
}

/** Configured lab test names; invalid JSON or an empty list falls back to the placeholder list. */
export function LabTestNames(ctx: ModuleContext): string[] {
  const raw = Safe<string>(ctx, LAB_TESTS_KEY, '');
  if (raw !== '') {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const names = parsed.filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '');
        if (names.length > 0) return names.map((name) => name.trim());
      }
    } catch {
      ctx.logger.Warn('rx: lab test list setting is not valid JSON, using placeholder list');
    }
  }
  return [...DEFAULT_LAB_TESTS];
}

export function LabNumericMax(ctx: ModuleContext): number {
  const value = Safe<number>(ctx, LAB_NUMERIC_MAX_KEY, DEFAULT_LAB_NUMERIC_MAX);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_LAB_NUMERIC_MAX;
}

export interface ClinicProfile {
  name: string;
  phone: string | null;
  address: string | null;
}

export function ClinicProfileOf(ctx: ModuleContext): ClinicProfile {
  const phone = Safe<string>(ctx, 'clinic.phone', '');
  const address = Safe<string>(ctx, 'clinic.address', '');
  return { name: Safe<string>(ctx, 'clinic.name', 'Clinic'), phone: phone || null, address: address || null };
}
