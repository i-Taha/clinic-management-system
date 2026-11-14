import type { Db } from '../../../shared/db';
import type { FieldCipher } from '../../../shared/crypto';
import {
  ACTIVE_STATUSES,
  type AppointmentRow,
  type AppointmentStatus,
  type AppointmentType,
} from '../types/appointment-types';

const COLUMNS = `id, patient_id AS patientId, doctor_id AS doctorId, start_at AS startAt, end_at AS endAt,
  appointment_type AS appointmentType, status, reason_enc AS reasonEnc, queue_date AS queueDate,
  queue_number AS queueNumber, checked_in_at AS checkedInAt, cancelled_at AS cancelledAt,
  cancel_reason AS cancelReason, rescheduled_from_id AS rescheduledFromId, created_at AS createdAt,
  created_by AS createdBy, updated_at AS updatedAt, updated_by AS updatedBy`;

const ACTIVE_LIST = ACTIVE_STATUSES.map((status) => `'${status}'`).join(',');

const FILTER_CLAUSE = `(? IS NULL OR start_at >= ?) AND (? IS NULL OR start_at < ?)
  AND (? IS NULL OR doctor_id = ?) AND (? IS NULL OR patient_id = ?) AND (? IS NULL OR status = ?)`;

export interface NewAppointment {
  id: string;
  patientId: string;
  doctorId: string;
  startAt: string;
  endAt: string;
  type: AppointmentType;
  status: AppointmentStatus;
  reason: string | null;
  queueDate: string | null;
  queueNumber: number | null;
  checkedInAt: string | null;
  rescheduledFromId: string | null;
  actorId: string;
  now: string;
}

export interface AppointmentFilter {
  fromIso?: string;
  toIso?: string;
  doctorId?: string;
  patientId?: string;
  status?: AppointmentStatus;
}

export interface StatusChange {
  id: string;
  status: AppointmentStatus;
  now: string;
  /** Null keeps the previous updater (system transitions from events). */
  actorId: string | null;
}

/** SQL for the appointments table. `reason_enc` is encrypted with AAD `appointments.reason_enc.<id>` (PHI). */
export class AppointmentRepository {
  constructor(private readonly cipher: FieldCipher) {}

  private ReasonContext(id: string): string {
    return `appointments.reason_enc.${id}`;
  }

  DecryptReason(row: AppointmentRow): string | null {
    return row.reasonEnc ? this.cipher.Decrypt(row.reasonEnc, this.ReasonContext(row.id)) : null;
  }

  Insert(db: Db, entry: NewAppointment): void {
    db.prepare(
      `INSERT INTO appointments (id, patient_id, doctor_id, start_at, end_at, appointment_type, status, reason_enc,
         queue_date, queue_number, checked_in_at, rescheduled_from_id, created_at, created_by, updated_at, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      entry.id,
      entry.patientId,
      entry.doctorId,
      entry.startAt,
      entry.endAt,
      entry.type,
      entry.status,
      this.cipher.EncryptNullable(entry.reason, this.ReasonContext(entry.id)),
      entry.queueDate,
      entry.queueNumber,
      entry.checkedInAt,
      entry.rescheduledFromId,
      entry.now,
      entry.actorId,
      entry.now,
      entry.actorId,
    );
  }

  FindById(db: Db, id: string): AppointmentRow | undefined {
    return db.prepare(`SELECT ${COLUMNS} FROM appointments WHERE id = ?`).get(id) as AppointmentRow | undefined;
  }

  private FilterParams(filter: AppointmentFilter): (string | null)[] {
    return [
      filter.fromIso ?? null,
      filter.fromIso ?? null,
      filter.toIso ?? null,
      filter.toIso ?? null,
      filter.doctorId ?? null,
      filter.doctorId ?? null,
      filter.patientId ?? null,
      filter.patientId ?? null,
      filter.status ?? null,
      filter.status ?? null,
    ];
  }

  List(db: Db, filter: AppointmentFilter, limit: number, offset = 0): AppointmentRow[] {
    return db
      .prepare(`SELECT ${COLUMNS} FROM appointments WHERE ${FILTER_CLAUSE} ORDER BY start_at, id LIMIT ? OFFSET ?`)
      .all(...this.FilterParams(filter), limit, offset) as AppointmentRow[];
  }

  Count(db: Db, filter: AppointmentFilter): number {
    const row = db
      .prepare(`SELECT COUNT(*) AS total FROM appointments WHERE ${FILTER_CLAUSE}`)
      .get(...this.FilterParams(filter)) as { total: number };
    return row.total;
  }

  /** Active appointment of the same doctor overlapping [startIso, endIso) (BR-APT-02). */
  FindDoctorOverlap(db: Db, doctorId: string, startIso: string, endIso: string): AppointmentRow | undefined {
    return db
      .prepare(
        `SELECT ${COLUMNS} FROM appointments
         WHERE doctor_id = ? AND status IN (${ACTIVE_LIST}) AND start_at < ? AND end_at > ? LIMIT 1`,
      )
      .get(doctorId, endIso, startIso) as AppointmentRow | undefined;
  }

  /** Active appointment of the same patient overlapping [startIso, endIso) (BR-APT-03). */
  FindPatientOverlap(db: Db, patientId: string, startIso: string, endIso: string): AppointmentRow | undefined {
    return db
      .prepare(
        `SELECT ${COLUMNS} FROM appointments
         WHERE patient_id = ? AND status IN (${ACTIVE_LIST}) AND start_at < ? AND end_at > ? LIMIT 1`,
      )
      .get(patientId, endIso, startIso) as AppointmentRow | undefined;
  }

  /** Active appointments of a doctor overlapping [startIso, endIso): used to compute free slots. */
  ListActiveForDoctor(db: Db, doctorId: string, startIso: string, endIso: string): AppointmentRow[] {
    return db
      .prepare(
        `SELECT ${COLUMNS} FROM appointments
         WHERE doctor_id = ? AND status IN (${ACTIVE_LIST}) AND start_at < ? AND end_at > ? ORDER BY start_at`,
      )
      .all(doctorId, endIso, startIso) as AppointmentRow[];
  }

  ListFutureActiveForPatient(db: Db, patientId: string, nowIso: string): AppointmentRow[] {
    return db
      .prepare(
        `SELECT ${COLUMNS} FROM appointments
         WHERE patient_id = ? AND status = 'scheduled' AND start_at >= ? ORDER BY start_at`,
      )
      .all(patientId, nowIso) as AppointmentRow[];
  }

  /** Appointments with a queue number on `queueDate`, in arrival order. */
  ListQueue(db: Db, queueDate: string, doctorId: string | null): AppointmentRow[] {
    return db
      .prepare(
        `SELECT ${COLUMNS} FROM appointments
         WHERE queue_date = ? AND (? IS NULL OR doctor_id = ?) ORDER BY queue_number, id`,
      )
      .all(queueDate, doctorId, doctorId) as AppointmentRow[];
  }

  UpdateStatus(db: Db, change: StatusChange): void {
    db.prepare(
      `UPDATE appointments SET status = ?, updated_at = ?, updated_by = COALESCE(?, updated_by) WHERE id = ?`,
    ).run(change.status, change.now, change.actorId, change.id);
  }

  MarkCancelled(db: Db, id: string, reason: string, now: string, actorId: string): void {
    db.prepare(
      `UPDATE appointments SET status = 'cancelled', cancelled_at = ?, cancel_reason = ?, updated_at = ?,
         updated_by = ? WHERE id = ?`,
    ).run(now, reason, now, actorId, id);
  }

  MarkCheckedIn(db: Db, id: string, queueDate: string, queueNumber: number, now: string, actorId: string): void {
    db.prepare(
      `UPDATE appointments SET status = 'checked_in', queue_date = ?, queue_number = ?, checked_in_at = ?,
         updated_at = ?, updated_by = ? WHERE id = ?`,
    ).run(queueDate, queueNumber, now, now, actorId, id);
  }
}
