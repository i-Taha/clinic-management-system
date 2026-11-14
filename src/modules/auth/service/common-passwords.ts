import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Logger } from '../../../shared/logger';

export const COMMON_PASSWORDS_RELATIVE_PATH = ['src', 'modules', 'auth', 'data', 'common-passwords.txt'];

/** Minimal built-in fallback used only when the data file is missing (the problem is logged). */
const FALLBACK_BLOCKLIST = [
  'password1234',
  'password12345',
  'qwertyuiop12',
  'qwerty123456',
  '123456789012',
  'iloveyou1234',
  'welcome12345',
  'administrator',
  'letmein123456',
];

/** Parses blocklist text: one lowercase entry per line, `#` lines and blanks ignored. */
export function ParseBlocklist(text: string): Set<string> {
  const entries = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim().toLowerCase();
    if (trimmed !== '' && !trimmed.startsWith('#')) entries.add(trimmed);
  }
  return entries;
}

/** Loads the common-password blocklist from the module data file (path relative to the application root). */
export function LoadCommonPasswords(appRoot: string, logger: Logger): Set<string> {
  const filePath = join(appRoot, ...COMMON_PASSWORDS_RELATIVE_PATH);
  if (!existsSync(filePath)) {
    logger.Warn('common-password blocklist file missing; using the small built-in fallback list');
    return new Set(FALLBACK_BLOCKLIST);
  }
  return ParseBlocklist(readFileSync(filePath, 'utf8'));
}
