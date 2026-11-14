import type { SettingValue } from '../../../shared/contracts';

export type SettingValueType = 'string' | 'integer' | 'boolean' | 'json';
export type SettingGroup =
  'clinic' | 'operations' | 'billing' | 'security' | 'retention' | 'backup' | 'clinical';

/** Native (typed) value of a setting: JSON settings are objects, the rest are scalars. */
export type TypedSettingValue = string | number | boolean | Record<string, unknown> | null;

export interface SettingItem {
  key: string;
  group: SettingGroup;
  valueType: SettingValueType;
  value: TypedSettingValue;
  defaultValue: TypedSettingValue;
  description: string;
  /** Free-text note, for example "placeholder until CQ-019 is answered". */
  note: string | null;
  updatedAt: string | null;
  /** True when the stored value differs from the default (or exists in the table). */
  isDefault: boolean;
}

export interface StoredSettingRow {
  key: string;
  value: string;
  valueType: SettingValueType;
  updatedAt: string;
}

export interface SettingChange {
  key: string;
  oldValue: TypedSettingValue;
  newValue: TypedSettingValue;
}

export interface ActorContext {
  userId: string;
  username: string;
  roleId: string;
  sourceIp: string | null;
}

export type { SettingValue };
