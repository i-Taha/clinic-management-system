import { AppError } from '../../../shared/http';
import type { StartVisitInput, UpdateVisitInput, VisitListQuery } from '../validation/visit-schemas';
import type {
  Actor,
  PatientBanner,
  VisitBillingSummary,
  VisitDetail,
  VisitDto,
  VisitListItem,
  VisitRow,
} from '../types/visit-types';
import { ReadVitalLimits } from './vitals-limits';
import { BuildAudit, DoctorNameOf, OrNull, RequireOpenVisit, RequireVisit, type VisDeps } from './vis-deps';
import { ToDiagnosisDto, ToNoteDto, ToVisitDto } from './visit-mapper';

export const REQUIRE_DIAGNOSIS_SETTING = 'visits.requireDiagnosisToComplete';

export class VisitService {
  constructor(private readonly deps: VisDeps) {}

  /** US-VIS-001: from a checked-in appointment, or a walk-in (patient + doctor). Emits VisitStarted after commit. */
  StartVisit(actor: Actor, input: StartVisitInput): VisitDto {
    const { ctx, visits } = this.deps;
    const target = input.appointmentId ? this.ResolveAppointment(input.appointmentId) : this.ResolveWalkIn(input);
    const id = ctx.ids.NewId();
    const nowIso = ctx.clock.NowIso();
    ctx.WithTransaction((db) => {
      visits.Insert({ id, appointmentId: input.appointmentId ?? null, patientId: target.patientId, doctorId: target.doctorId, startedAt: nowIso, actorId: actor.userId });
      ctx.ports.audit.Record(
        BuildAudit(actor, 'visit.started', 'visit', id, input.appointmentId ? 'from appointment' : 'walk-in'),
        db,
      );
    });
    ctx.Publish('VisitStarted', { visitId: id, appointmentId: input.appointmentId ?? null, patientId: target.patientId });
    return ToVisitDto(this.deps, visits.FindById(id) as VisitRow);
  }

  private ResolveAppointment(appointmentId: string): { patientId: string; doctorId: string } {
    const { visits } = this.deps;
    const existing = visits.FindByAppointment(appointmentId);
    if (existing) throw AppError.Conflict('CONFLICT', 'A visit was already started for this appointment', { visitId: existing.id });
    const appointment = this.FetchAppointment(appointmentId);
    if (!appointment) throw AppError.NotFound('Appointment not found');
    if (appointment.status !== 'checked_in') {
      throw AppError.Conflict('INVALID_STATE', 'A visit can only be started for a checked-in appointment');
    }
    return { patientId: appointment.patientId, doctorId: appointment.doctorId };
  }

  /** APT failure degrades only this path (503), never the rest of VIS (G-26). */
  private FetchAppointment(appointmentId: string) {
    try {
      return this.deps.ports.appointments.GetAppointment(appointmentId);
    } catch (error) {
      this.deps.ctx.logger.Warn('visits: appointment lookup failed', { error: error instanceof Error ? error.message : 'unknown' });
      throw new AppError(503, 'MODULE_DEGRADED', 'Appointments are temporarily unavailable; start a walk-in visit instead');
    }
  }

  private ResolveWalkIn(input: StartVisitInput): { patientId: string; doctorId: string } {
    const { visits, ports } = this.deps;
    const patientId = input.patientId as string;
    const doctorId = input.doctorId as string;
    if (!ports.patients.Exists(patientId)) throw AppError.NotFound('Patient not found');
    if (!ports.patients.IsActive(patientId)) throw AppError.Conflict('INVALID_STATE', 'The patient record is deactivated');
    const doctor = ports.staff.GetStaffProfile(doctorId);
    if (!doctor || !doctor.isDoctor) throw AppError.Validation('Validation failed', { doctorId: ['must be an active doctor'] });
    const open = visits.FindOpenFor(patientId, doctorId);
    if (open) throw AppError.Conflict('CONFLICT', 'This patient already has an open visit with this doctor', { visitId: open.id });
    return { patientId, doctorId };
  }

  /** Doctor edits chief complaint, history, examination, plan, follow-up date (open visits only). */
  UpdateVisit(actor: Actor, visitId: string, input: UpdateVisitInput): VisitDto {
    const { ctx, visits } = this.deps;
    RequireOpenVisit(this.deps, visitId);
    const fields = { ...input };
    ctx.WithTransaction((db) => {
      visits.UpdateContent(visitId, fields, actor.userId, ctx.clock.NowIso());
      ctx.ports.audit.Record(BuildAudit(actor, 'visit.updated', 'visit', visitId, `fields: ${Object.keys(input).join(', ')}`), db);
    });
    return ToVisitDto(this.deps, visits.FindById(visitId) as VisitRow);
  }

  /** Completes the visit; requires at least one diagnosis unless the clinic setting turns that off. Emits VisitCompleted. */
  CompleteVisit(actor: Actor, visitId: string): VisitDto {
    const { ctx, visits, diagnoses } = this.deps;
    const visit = RequireOpenVisit(this.deps, visitId);
    if (this.DiagnosisRequired() && diagnoses.Count(visitId) === 0) {
      throw AppError.BusinessRule('VIS-COMPLETE-REQUIRES-DIAGNOSIS', 'Add at least one diagnosis before completing the visit');
    }
    ctx.WithTransaction((db) => {
      if (!visits.Complete(visitId, actor.userId, ctx.clock.NowIso())) {
        throw AppError.Conflict('INVALID_STATE', 'The visit is already completed');
      }
      ctx.ports.audit.Record(BuildAudit(actor, 'visit.completed', 'visit', visitId, 'status: completed'), db);
    });
    ctx.Publish('VisitCompleted', { visitId, patientId: visit.patientId, appointmentId: visit.appointmentId });
    return ToVisitDto(this.deps, visits.FindById(visitId) as VisitRow);
  }

  private DiagnosisRequired(): boolean {
    try {
      return this.deps.ctx.ports.settings.GetSettingOr<boolean>(REQUIRE_DIAGNOSIS_SETTING, true) !== false;
    } catch {
      return true;
    }
  }

  /** Visit with vitals, diagnoses, notes and the patient banner. Audited as visit, vitals and note reads. */
  GetDetail(actor: Actor, visitId: string): VisitDetail {
    const { ctx, vitals, diagnoses, notes } = this.deps;
    const row = RequireVisit(this.deps, visitId);
    const vitalRows = vitals.ListForVisit(visitId);
    const noteRows = notes.ListForVisit(visitId);
    ctx.WithTransaction((db) => {
      ctx.ports.audit.Record(BuildAudit(actor, 'visit.read', 'visit', visitId, 'visit detail'), db);
      ctx.ports.audit.Record(BuildAudit(actor, 'vitals.read', 'visit', visitId, `${vitalRows.length} vitals records`), db);
      ctx.ports.audit.Record(BuildAudit(actor, 'note.read', 'visit', visitId, `${noteRows.length} notes`), db);
    });
    return {
      visit: ToVisitDto(this.deps, row),
      patient: this.BuildBanner(actor, row.patientId),
      vitals: vitalRows,
      vitalsLimits: ReadVitalLimits(ctx),
      vitalsLimitsProvisional: true,
      diagnoses: diagnoses.ListForVisit(visitId).map((diagnosis) => ToDiagnosisDto(this.deps, diagnosis)),
      notes: noteRows.map((note) => ToNoteDto(this.deps, note)),
    };
  }

  /** Name and allergies for the workspace header. A PAT failure degrades the banner instead of failing the visit (G-26). */
  private BuildBanner(actor: Actor, patientId: string): PatientBanner {
    const { ports, ctx } = this.deps;
    try {
      return {
        displayName: ports.patients.GetDisplayName(patientId, actor),
        allergies: ports.patients.GetAllergies(patientId, actor),
        unavailable: false,
      };
    } catch (error) {
      ctx.logger.Warn('visits: patient banner unavailable', { error: error instanceof Error ? error.message : 'unknown' });
      return { displayName: null, allergies: null, unavailable: true };
    }
  }

  /** Paged list of visits (worklist of open visits, or all). Audited as a list read; no PHI in the audit summary. */
  List(actor: Actor, query: VisitListQuery): { items: VisitListItem[]; total: number } {
    const { ctx, visits } = this.deps;
    const { rows, total } = visits.List({
      status: query.status,
      patientId: query.patientId,
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
    });
    ctx.ports.audit.Record(BuildAudit(actor, 'visit.list', 'visit', null, 'visit list'), ctx.db);
    return { items: rows.map((row) => this.ToListItem(actor, row)), total };
  }

  /** US-VIS-006: visit history of one patient, newest first; audited against the patient. */
  ListPatientVisits(actor: Actor, patientId: string): VisitListItem[] {
    const { ctx, visits, ports } = this.deps;
    if (!ports.patients.Exists(patientId)) throw AppError.NotFound('Patient not found');
    const { rows } = visits.List({ patientId, limit: 500, offset: 0 });
    ctx.ports.audit.Record(BuildAudit(actor, 'visit.history.read', 'patient', patientId, `${rows.length} visits`), ctx.db);
    return rows.map((row) => this.ToListItem(actor, row));
  }

  private ToListItem(actor: Actor, row: VisitRow): VisitListItem {
    const { diagnoses, ports } = this.deps;
    const summary = diagnoses.SummaryFor(row.id);
    const patientName = OrNull(() => ports.patients.GetDisplayName(row.patientId, actor));
    return {
      id: row.id,
      patientId: row.patientId,
      patientName,
      doctorId: row.doctorId,
      doctorName: DoctorNameOf(this.deps, row.doctorId),
      appointmentId: row.appointmentId,
      status: row.status,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      primaryDiagnosisCode: summary.primaryCode,
      diagnosisCount: summary.count,
    };
  }

  /** For BIL: IDs, timestamps and counts only. Not audited (no PHI leaves VIS). Null when the visit is unknown. */
  GetBillingSummary(visitId: string): VisitBillingSummary | null {
    const { visits, diagnoses } = this.deps;
    const row = visits.FindById(visitId);
    if (!row) return null;
    return {
      visitId: row.id,
      patientId: row.patientId,
      doctorId: row.doctorId,
      appointmentId: row.appointmentId,
      status: row.status,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      diagnosisCount: diagnoses.Count(visitId),
    };
  }

  IsKnown(visitId: string): boolean {
    return this.deps.visits.FindById(visitId) !== null;
  }

  IsOpen(visitId: string): boolean {
    return this.deps.visits.FindById(visitId)?.status === 'open';
  }
}
