import type { FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import type { VisitContent, VisitRow, VisitStatus } from '../types/visit-types';

const COLUMNS = `id, appointment_id AS appointmentId, patient_id AS patientId, doctor_id AS doctorId, status,
  started_at AS startedAt, ended_at AS endedAt, chief_complaint_enc AS chiefComplaintEnc, history_enc AS historyEnc,
  examination_enc AS examinationEnc, plan_enc AS planEnc, follow_up_date AS followUpDate, created_by AS createdBy,
  created_at AS createdAt, updated_by AS updatedBy, updated_at AS updatedAt`;

export interface NewVisit {
  id: string;
  appointmentId: string | null;
  patientId: string;
  doctorId: string;
  startedAt: string;
  actorId: string;
}

export interface VisitFilter {
  status?: VisitStatus;
  patientId?: string;
  limit: number;
  offset: number;
}

/** Visits table. Clinical text columns are encrypted with AAD `visits.<column>.<rowId>`. */
export class VisitRepository {
  constructor(
    private readonly db: Db,
    private readonly cipher: FieldCipher,
  ) {}

  Insert(visit: NewVisit): void {
    this.db
      .prepare(
        `INSERT INTO visits (id, appointment_id, patient_id, doctor_id, status, started_at, created_by, created_at,
                             updated_by, updated_at)
         VALUES (?, ?, ?, ?, 'open', ?, ?, ?, ?, ?)`,
      )
      .run(visit.id, visit.appointmentId, visit.patientId, visit.doctorId, visit.startedAt, visit.actorId, visit.startedAt, visit.actorId, visit.startedAt);
  }

  /** Writes encrypted text for the given fields (undefined = unchanged, empty string = cleared). */
  UpdateContent(id: string, fields: Partial<VisitContent>, actorId: string, nowIso: string): void {
    const sets: string[] = [];
    const values: Array<string | null> = [];
    const encrypted: Array<[keyof VisitContent, string]> = [
      ['chiefComplaint', 'chief_complaint_enc'],
      ['history', 'history_enc'],
      ['examination', 'examination_enc'],
      ['plan', 'plan_enc'],
    ];
    for (const [field, column] of encrypted) {
      const value = fields[field];
      if (value === undefined) continue;
      sets.push(`${column} = ?`);
      values.push(this.cipher.EncryptNullable(value, `visits.${column}.${id}`));
    }
    if (fields.followUpDate !== undefined) {
      sets.push('follow_up_date = ?');
      values.push(fields.followUpDate);
    }
    sets.push('updated_by = ?', 'updated_at = ?');
    values.push(actorId, nowIso);
    this.db.prepare(`UPDATE visits SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
  }

  Complete(id: string, actorId: string, nowIso: string): boolean {
    const result = this.db
      .prepare(
        `UPDATE visits SET status = 'completed', ended_at = ?, updated_by = ?, updated_at = ? WHERE id = ? AND status = 'open'`,
      )
      .run(nowIso, actorId, nowIso, id);
    return result.changes === 1;
  }

  FindById(id: string): VisitRow | null {
    return (this.db.prepare(`SELECT ${COLUMNS} FROM visits WHERE id = ?`).get(id) as VisitRow | undefined) ?? null;
  }

  FindByAppointment(appointmentId: string): VisitRow | null {
    return (
      (this.db.prepare(`SELECT ${COLUMNS} FROM visits WHERE appointment_id = ?`).get(appointmentId) as VisitRow | undefined) ??
      null
    );
  }

  FindOpenFor(patientId: string, doctorId: string): VisitRow | null {
    return (
      (this.db
        .prepare(`SELECT ${COLUMNS} FROM visits WHERE patient_id = ? AND doctor_id = ? AND status = 'open'`)
        .get(patientId, doctorId) as VisitRow | undefined) ?? null
    );
  }

  List(filter: VisitFilter): { rows: VisitRow[]; total: number } {
    const where: string[] = [];
    const params: string[] = [];
    if (filter.status) {
      where.push('status = ?');
      params.push(filter.status);
    }
    if (filter.patientId) {
      where.push('patient_id = ?');
      params.push(filter.patientId);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT ${COLUMNS} FROM visits ${clause} ORDER BY started_at DESC, id LIMIT ? OFFSET ?`)
      .all(...params, filter.limit, filter.offset) as VisitRow[];
    const total = (this.db.prepare(`SELECT COUNT(*) AS n FROM visits ${clause}`).get(...params) as { n: number }).n;
    return { rows, total };
  }

  /** Decrypts the clinical text of a visit row. */
  ReadContent(row: VisitRow): VisitContent {
    const read = (value: string | null, column: string) => this.cipher.DecryptNullable(value, `visits.${column}.${row.id}`);
    return {
      chiefComplaint: read(row.chiefComplaintEnc, 'chief_complaint_enc'),
      history: read(row.historyEnc, 'history_enc'),
      examination: read(row.examinationEnc, 'examination_enc'),
      plan: read(row.planEnc, 'plan_enc'),
      followUpDate: row.followUpDate,
    };
  }
}
