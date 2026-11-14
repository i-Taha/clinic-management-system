import { AppError } from '../../../shared/http';
import type { Actor, PrescriptionDto, PrescriptionRow, PrescriptionSummaryDto, PrintablePrescription } from '../types/rx-types';
import type { ListPrescriptionsQuery } from '../validation/rx-schemas';
import { PresentLine, PresentPrescription } from './prescription-presenter';
import { BuildAudit, Dependency, ViewerOf, type RxDeps } from './rx-deps';
import { ClinicProfileOf } from './rx-settings';

export const PRINT_NOTICE = 'Printed prescription only — no electronic transmission; controlled substances not supported';
const PRINTABLE = ['issued', 'partially_dispensed', 'dispensed'];

function Summarize(row: PrescriptionRow & { lineCount: number }): PrescriptionSummaryDto {
  return {
    id: row.id,
    visitId: row.visitId,
    patientId: row.patientId,
    status: row.status,
    issuedAt: row.issuedAt,
    createdAt: row.createdAt,
    lineCount: row.lineCount,
  };
}

/** Audited reads and the print view (US-RX-001 read side, US-RX-003). */
export class PrescriptionQueryService {
  constructor(private readonly deps: RxDeps) {}

  Get(actor: Actor, id: string): PrescriptionDto {
    const { ctx, prescriptions } = this.deps;
    return ctx.WithTransaction((db) => {
      const row = prescriptions.FindById(db, id);
      if (!row) throw AppError.NotFound('Prescription not found');
      ctx.ports.audit.Record(BuildAudit(actor, 'rx.read', 'prescription', id, `status=${row.status}`), db);
      return PresentPrescription(prescriptions, row, prescriptions.FindLines(db, id), actor.permissions.includes('rx.write'));
    });
  }

  List(actor: Actor, query: ListPrescriptionsQuery & { visitId?: string }): { items: PrescriptionSummaryDto[]; total: number } {
    const { ctx, prescriptions } = this.deps;
    return ctx.WithTransaction((db) => {
      const { rows, total } = prescriptions.List(db, {
        statuses: query.status,
        patientId: query.patientId,
        visitId: query.visitId,
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
      });
      ctx.ports.audit.Record(BuildAudit(actor, 'rx.list', 'prescription', null, `count=${rows.length}`), db);
      return { items: rows.map(Summarize), total };
    });
  }

  /** Printable data; the UI renders it with PrintLayout. Draft and cancelled prescriptions are not printable. */
  Print(actor: Actor, id: string): PrintablePrescription {
    const { ctx, externals, prescriptions } = this.deps;
    const row = prescriptions.FindById(ctx.db, id);
    if (!row) throw AppError.NotFound('Prescription not found');
    if (!PRINTABLE.includes(row.status)) {
      throw AppError.Conflict('INVALID_STATE', 'Only issued prescriptions can be printed');
    }
    const patientName = Dependency(ctx, 'patient', () => externals.GetPatientDisplayName(row.patientId, ViewerOf(actor)));
    const doctorName = Dependency(ctx, 'staff', () => externals.GetDoctorName(row.doctorId));
    return ctx.WithTransaction((db) => {
      ctx.ports.audit.Record(BuildAudit(actor, 'rx.print', 'prescription', id, `status=${row.status}`), db);
      return {
        clinic: ClinicProfileOf(ctx),
        prescriptionId: id,
        status: row.status,
        date: row.issuedAt ?? row.createdAt,
        patientName,
        doctorName,
        lines: prescriptions.FindLines(db, id).map((line) => PresentLine(prescriptions, line)),
        notice: PRINT_NOTICE,
      };
    });
  }
}
