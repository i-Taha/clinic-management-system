import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import manifestJson from './module.manifest.json';
import { BackupRegistryRepository } from './repository/backup-registry-repository';
import { EncryptionRepository } from './repository/encryption-repository';
import { SettingsRepository } from './repository/settings-repository';
import { RegisterBackupRoutes } from './routes/backup-routes';
import { RegisterInsightRoutes } from './routes/insight-routes';
import { CreateMaintenanceGate } from './routes/maintenance-gate';
import { RegisterSettingsRoutes } from './routes/settings-routes';
import { BackupService } from './service/backup-service';
import { EncryptionStatusService } from './service/encryption-status-service';
import { MaintenanceState } from './service/maintenance-state';
import { ModuleStateService } from './service/module-state-service';
import { RestoreService } from './service/restore-service';
import { RetentionService } from './service/retention-service';
import { SettingsService } from './service/settings-service';

export const manifest = manifestJson as ModuleManifest;

/** QA/test helper: scans a raw database (or backup) file for plaintext canaries (US-SET-005). */
export { ScanFileForCanaries, type PlaintextFinding } from './service/plaintext-scan';

/**
 * Settings & Backup (SET). Provides the `settings` port (typed settings and the Admin module switch, read by
 * the kernel module gate) and the Admin endpoints for settings, modules, backup/restore, retention and
 * encryption status. Other modules must import nothing but this file.
 */
export function CreateModule(ctx: ModuleContext): ClinicModule {
  const settingsRepository = new SettingsRepository(ctx.db);
  const registry = new BackupRegistryRepository(ctx.db);
  const maintenance = new MaintenanceState();
  const modules = new ModuleStateService(ctx, settingsRepository);
  const settings = new SettingsService(ctx, settingsRepository, (code) => modules.GetState(code));
  const backups = new BackupService(ctx, registry, settings, maintenance);
  const restores = new RestoreService(ctx, registry, backups, maintenance, () => {
    settings.Refresh();
    modules.Refresh();
  });
  const retention = new RetentionService(ctx, settings);
  const encryption = new EncryptionStatusService(ctx, new EncryptionRepository(ctx.db));

  const router = ctx.http.CreateRouter();
  router.use(CreateMaintenanceGate(maintenance));
  RegisterSettingsRoutes(router, ctx, settings, modules);
  RegisterBackupRoutes(router, ctx, backups, restores, maintenance);
  RegisterInsightRoutes(router, ctx, retention, encryption);

  return { code: 'SET', manifest, router, provides: { settings } };
}
