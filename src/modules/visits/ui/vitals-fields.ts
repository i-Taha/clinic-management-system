import type { VitalName } from './vis-api';

export interface VitalField {
  name: VitalName;
  label: string;
  /** Unit shown to the user. */
  unit: string;
  /** Multiplier from the entered value to the API unit (temperature C -> tenths, kg -> g, cm -> mm). */
  factor: number;
}

export const VITAL_FIELDS: readonly VitalField[] = [
  { name: 'systolicMmhg', label: 'Systolic blood pressure', unit: 'mmHg', factor: 1 },
  { name: 'diastolicMmhg', label: 'Diastolic blood pressure', unit: 'mmHg', factor: 1 },
  { name: 'heartRateBpm', label: 'Heart rate', unit: 'bpm', factor: 1 },
  { name: 'temperatureCx10', label: 'Temperature', unit: 'degrees C', factor: 10 },
  { name: 'respiratoryRate', label: 'Respiratory rate', unit: 'breaths/min', factor: 1 },
  { name: 'spo2Pct', label: 'Oxygen saturation', unit: '%', factor: 1 },
  { name: 'weightG', label: 'Weight', unit: 'kg', factor: 1000 },
  { name: 'heightMm', label: 'Height', unit: 'cm', factor: 10 },
];

export type VitalValues = Record<VitalName, string>;

export function EmptyVitalValues(): VitalValues {
  return Object.fromEntries(VITAL_FIELDS.map((field) => [field.name, ''])) as VitalValues;
}

/** Converts what the user typed to API units; blank fields are skipped, non-numbers produce a message. */
export function ToVitalsPayload(values: VitalValues): { payload: Partial<Record<VitalName, number>>; errors: Record<string, string> } {
  const payload: Partial<Record<VitalName, number>> = {};
  const errors: Record<string, string> = {};
  for (const field of VITAL_FIELDS) {
    const text = values[field.name].trim();
    if (text === '') continue;
    const number = Number(text);
    if (!Number.isFinite(number)) errors[field.name] = 'Enter a number';
    else payload[field.name] = Math.round(number * field.factor);
  }
  if (Object.keys(payload).length === 0 && Object.keys(errors).length === 0) errors._ = 'Enter at least one vital sign';
  return { payload, errors };
}

/** Value in the user's unit for display, e.g. 368 -> "36.8". */
export function ShowVital(field: VitalField, apiValue: number | null): string {
  return apiValue === null ? '-' : String(apiValue / field.factor);
}

/** Allowed range in the user's unit, from the server's limits. */
export function ShowRange(field: VitalField, limit: { min: number; max: number }): string {
  return `${limit.min / field.factor} to ${limit.max / field.factor} ${field.unit}`;
}
