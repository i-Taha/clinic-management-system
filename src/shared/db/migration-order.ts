/** Migration folder codes in dependency order (architecture 3.3 step 6). CORE holds shared-kernel tables. */
export const MIGRATION_ORDER = [
  'CORE',
  'AUD',
  'AUT',
  'SET',
  'PAT',
  'APT',
  'VIS',
  'INV',
  'RX',
  'BIL',
] as const;
export type MigrationModuleCode = (typeof MIGRATION_ORDER)[number];

/** Core modules: if their migrations fail the application must not serve PHI (fail closed). */
export const CORE_MIGRATION_MODULES: readonly MigrationModuleCode[] = ['CORE', 'AUD', 'AUT'];
