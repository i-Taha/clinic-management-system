export type SettingValue = string | number | boolean | null;
export type ModuleState = 'enabled' | 'disabled';

/** Read-only access to settings, implemented by SET. Modules never import SET directly. */
export interface SettingsReaderPort {
  GetSetting(key: string): SettingValue;
  GetSettingOr<T extends string | number | boolean>(key: string, fallback: T): T;
  /** Admin enable/disable switch for optional modules (US-SET-002). */
  GetModuleState(code: string): ModuleState;
}
