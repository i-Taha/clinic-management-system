import { z } from 'zod';

export const MIN_PASSPHRASE_LENGTH = 12;
export const BACKUP_FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.cmsbk$/;

const passphrase = z
  .string()
  .min(MIN_PASSPHRASE_LENGTH, `at least ${MIN_PASSPHRASE_LENGTH} characters`)
  .max(256, 'at most 256 characters');

export const createBackupBody = z.strictObject({ passphrase });

export const backupIdParams = z.strictObject({ id: z.uuid() });

export const verifyBackupBody = z.strictObject({ passphrase });

export const restoreBody = z.strictObject({
  fileName: z.string().regex(BACKUP_FILE_NAME, 'invalid backup file name'),
  passphrase,
  confirm: z.literal('RESTORE', { error: 'type RESTORE to confirm' }),
});
