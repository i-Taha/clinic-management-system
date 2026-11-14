import type { SettingValue } from '../../../shared/contracts';
import type { SettingDefinition } from '../validation/settings-definitions';
import type { StoredSettingRow, TypedSettingValue } from '../types/settings-types';

/** Serializes a typed value into the TEXT column. */
export function EncodeSettingValue(definition: SettingDefinition, value: TypedSettingValue): string {
  if (definition.valueType === 'json') return JSON.stringify(value);
  return String(value);
}

/** Parses a stored row; returns the default when the row is unreadable so corrupted data never crashes callers. */
export function DecodeSettingValue(definition: SettingDefinition, row: StoredSettingRow): TypedSettingValue {
  try {
    switch (definition.valueType) {
      case 'integer': {
        const parsed = Number(row.value);
        return Number.isInteger(parsed) ? parsed : definition.defaultValue;
      }
      case 'boolean':
        if (row.value === 'true') return true;
        return row.value === 'false' ? false : definition.defaultValue;
      case 'json':
        return JSON.parse(row.value) as TypedSettingValue;
      default:
        return row.value;
    }
  } catch {
    return definition.defaultValue;
  }
}

/** Port representation: JSON settings are returned as a JSON string. */
export function ToPortValue(value: TypedSettingValue): SettingValue {
  if (value !== null && typeof value === 'object') return JSON.stringify(value);
  return value;
}

/** Short, PHI-free rendering of a value for audit summaries; long or structured values show only their kind. */
export function FormatForAudit(value: TypedSettingValue): string {
  if (value === null) return 'null';
  if (typeof value === 'object') return '[json]';
  const text = String(value);
  return text.length > 40 ? `[${text.length} chars]` : text;
}
