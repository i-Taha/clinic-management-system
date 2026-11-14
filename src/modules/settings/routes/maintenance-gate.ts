import type { RequestHandler } from 'express';
import { AppError } from '../../../shared/http';
import type { MaintenanceState } from '../service/maintenance-state';

const ALLOWED_DURING_MAINTENANCE = [
  '/backups',
  '/system',
  '/settings',
  '/modules',
  '/retention',
  '/encryption',
];

/** While a restore runs, every API call outside SET (and /system) is refused with 503 so nothing writes mid-restore. */
export function CreateMaintenanceGate(maintenance: MaintenanceState): RequestHandler {
  return (req, _res, next) => {
    if (!maintenance.isActive) return next();
    const allowed = ALLOWED_DURING_MAINTENANCE.some(
      (prefix) => req.path === prefix || req.path.startsWith(`${prefix}/`),
    );
    if (allowed) return next();
    return next(
      new AppError(
        503,
        'MAINTENANCE_MODE',
        'The system is being restored from a backup. Please wait a moment.',
      ),
    );
  };
}
