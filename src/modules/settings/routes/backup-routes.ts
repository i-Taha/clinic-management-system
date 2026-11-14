import type { Router } from 'express';
import { GetValidated } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { BackupService } from '../service/backup-service';
import type { MaintenanceState } from '../service/maintenance-state';
import type { RestoreService } from '../service/restore-service';
import {
  backupIdParams,
  createBackupBody,
  restoreBody,
  verifyBackupBody,
} from '../validation/backup-schemas';
import { ActorFrom } from './route-helpers';

/** US-SET-003 (backup, list, verify) and US-SET-004 (restore). All routes need `backup.manage`. */
export function RegisterBackupRoutes(
  router: Router,
  ctx: ModuleContext,
  backups: BackupService,
  restores: RestoreService,
  maintenance: MaintenanceState,
): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get('/backups/status', Authorize('backup.manage'), (_req, res) => {
    SendOk(res, { maintenance: maintenance.Describe(), directory: backups.GetBackupDirectory() });
  });

  router.get('/backups', Authorize('backup.manage'), (_req, res) => {
    SendOk(res, { items: backups.List(), directory: backups.GetBackupDirectory() });
  });

  router.post(
    '/backups',
    Authorize('backup.manage'),
    Validate({ body: createBackupBody }),
    async (req, res) => {
      const { body } = GetValidated<{ passphrase: string }>(req);
      SendOk(res, await backups.CreateBackup(body.passphrase, ActorFrom(req)), {}, 201);
    },
  );

  router.post(
    '/backups/restore',
    Authorize('backup.manage'),
    Validate({ body: restoreBody }),
    async (req, res) => {
      const { body } = GetValidated<{ fileName: string; passphrase: string }>(req);
      SendOk(res, await restores.Restore(body, ActorFrom(req)));
    },
  );

  router.post(
    '/backups/:id/verify',
    Authorize('backup.manage'),
    Validate({ params: backupIdParams, body: verifyBackupBody }),
    async (req, res) => {
      const { body, params } = GetValidated<{ passphrase: string }, unknown, { id: string }>(req);
      SendOk(res, await backups.VerifyBackup(params.id, body.passphrase, ActorFrom(req)));
    },
  );
}
