import type { ReportQueryRegistry } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';

/** What the registration needs from the ModuleContext (a subset so it can be unit-tested without a full context). */
export interface ReportQueryContext {
  db: Db;
  reports: ReportQueryRegistry;
}

export interface DoctorNameRow {
  /** staff_profiles.id (what APT/VIS/RX store as doctor_id). */
  doctorId: string;
  userId: string;
  displayName: string;
}

/** Doctors with display names (staff data, not PHI) so reports can label and scope by doctor. */
function DoctorNames(db: Db): DoctorNameRow[] {
  return db
    .prepare(
      `SELECT s.id AS doctorId, u.id AS userId, u.display_name AS displayName
       FROM staff_profiles s JOIN users u ON u.id = s.user_id
       WHERE s.is_doctor = 1 ORDER BY u.display_name COLLATE NOCASE`,
    )
    .all() as DoctorNameRow[];
}

/** Read-only report queries of AUT for RPT. */
export function RegisterReportQueries(ctx: ReportQueryContext): void {
  // Unit-test contexts of this module may be built without the registry.
  const registry: ReportQueryRegistry | undefined = ctx.reports;
  if (!registry) return;
  registry.Register({ moduleCode: 'AUT', name: 'staff.doctorNames', Execute: () => DoctorNames(ctx.db) });
}
