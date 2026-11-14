import type { ClinicModule, ModuleContext } from '../../shared/module-api';
import { CreateExternalAdapters } from './integration/external-adapters';
import { BuildVisitsModule, manifest } from './module-factory';
import { RegisterReportQueries } from './reports/report-queries';
import type { VisServices } from './service/build-services';
import type { Actor, VisitBillingSummary, VisitDetail, VisitListItem } from './types/visit-types';

export { manifest };
export type { VisitBillingSummary, VisitDetail, VisitListItem };

/** Who is calling, as supplied by another module (same shape as PAT's ViewerContext). */
export interface ViewerContext {
  userId: string | null;
  username?: string | null;
  roleId?: string | null;
  sourceIp?: string | null;
  permissions: readonly string[];
}

let active: VisServices | null = null;

function Active(): VisServices {
  if (!active) throw new Error('Visits module (VIS) is not initialized');
  return active;
}

function ToActor(viewer: ViewerContext): Actor {
  return {
    userId: viewer.userId ?? 'unknown',
    username: viewer.username ?? 'unknown',
    roleId: viewer.roleId ?? 'unknown',
    sourceIp: viewer.sourceIp ?? null,
    permissions: viewer.permissions,
  };
}

/** Clinical Visits (VIS, M4). Public interface of this module = this file only; other modules import nothing else. */
export function CreateModule(ctx: ModuleContext): ClinicModule {
  const { module, services } = BuildVisitsModule(ctx, CreateExternalAdapters());
  active = services;
  RegisterReportQueries(ctx);
  return {
    ...module,
    Shutdown() {
      if (active === services) active = null;
    },
  };
}

/** Visit with vitals, diagnoses, notes and patient banner. Audited (visit, vitals and note reads). Null when unknown. */
export function GetVisit(id: string, viewer: ViewerContext): VisitDetail | null {
  const { visits } = Active();
  return visits.IsKnown(id) ? visits.GetDetail(ToActor(viewer), id) : null;
}

/** IDs, status, times and counts for invoicing; no clinical text. Null when unknown. */
export function GetVisitSummaryForBilling(visitId: string): VisitBillingSummary | null {
  return Active().visits.GetBillingSummary(visitId);
}

/** Visit history of a patient, newest first. Audited. */
export function ListPatientVisits(patientId: string, viewer: ViewerContext): VisitListItem[] {
  return Active().visits.ListPatientVisits(ToActor(viewer), patientId);
}

/** True while the visit exists and is not completed (RX uses it to accept prescriptions and lab orders). */
export function IsVisitOpen(visitId: string): boolean {
  return Active().visits.IsOpen(visitId);
}
