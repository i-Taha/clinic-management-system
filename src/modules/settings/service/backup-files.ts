import { mkdirSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { AppError } from '../../../shared/http';

export const BACKUP_FOLDER_MESSAGE = 'The backup folder is not available.';

/** Backup folder: the `backup.directory` setting when it is an absolute path, otherwise the configured default. */
export function ResolveBackupDirectory(settingValue: string, configuredDefault: string): string {
  const trimmed = settingValue.trim();
  return trimmed.length > 0 && isAbsolute(trimmed) ? resolve(trimmed) : resolve(configuredDefault);
}

export function BuildBackupFileName(prefix: string, now: Date, id: string): string {
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  return `${prefix}-${stamp}-${id.slice(0, 8)}.cmsbk`;
}

/** Creates the folder when needed and proves it is writable. Throws a clear, PHI-free AppError otherwise. */
export function EnsureWritableDirectory(directory: string): void {
  try {
    mkdirSync(directory, { recursive: true });
    const probe = join(directory, `.write-test-${process.pid}-${Date.now()}.tmp`);
    writeFileSync(probe, 'x');
    unlinkSync(probe);
  } catch {
    throw new AppError(422, 'BACKUP_FOLDER_UNAVAILABLE', BACKUP_FOLDER_MESSAGE);
  }
}

/** Writes through a temp file and renames, so a failure never leaves a partial `.cmsbk` behind. */
export function WriteFileAtomically(finalPath: string, data: Buffer): void {
  const tempPath = `${finalPath}.partial`;
  try {
    writeFileSync(tempPath, data, { mode: 0o600, flag: 'wx' });
    renameSync(tempPath, finalPath);
  } catch {
    rmSync(tempPath, { force: true });
    throw new AppError(422, 'BACKUP_FOLDER_UNAVAILABLE', BACKUP_FOLDER_MESSAGE);
  }
}

export const MASTER_KEY_FILE = 'master.key';

/** Reads the master key file so it can travel inside the encrypted payload; null when absent. */
export function ReadMasterKeyFile(keysDir: string): Buffer | null {
  try {
    return readFileSync(join(keysDir, MASTER_KEY_FILE));
  } catch {
    return null;
  }
}
