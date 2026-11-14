import type { Db } from '../../../shared/db';
import type { ConsentDto, ConsentMethod, ConsentType } from '../types/clinical-types';

const COLUMNS = `id, patient_id AS patientId, consent_type AS consentType, document_version AS documentVersion,
  method, acknowledged_at AS acknowledgedAt, recorded_by AS recordedBy, revoked_at AS revokedAt`;

export interface NewConsent {
  id: string;
  patientId: string;
  consentType: ConsentType;
  documentVersion: string;
  method: ConsentMethod;
  recordedBy: string;
  now: string;
}

/** Consents hold no free text, so no PHI column needs encryption (document version is clinic-defined). */
export class ConsentRepository {
  Insert(db: Db, input: NewConsent): void {
    db.prepare(
      `INSERT INTO patient_consents (id, patient_id, consent_type, document_version, method, acknowledged_at,
        recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      input.id,
      input.patientId,
      input.consentType,
      input.documentVersion,
      input.method,
      input.now,
      input.recordedBy,
    );
  }

  FindById(db: Db, patientId: string, id: string): ConsentDto | undefined {
    return db
      .prepare(`SELECT ${COLUMNS} FROM patient_consents WHERE id = ? AND patient_id = ?`)
      .get(id, patientId) as ConsentDto | undefined;
  }

  ListForPatient(db: Db, patientId: string): ConsentDto[] {
    return db
      .prepare(`SELECT ${COLUMNS} FROM patient_consents WHERE patient_id = ? ORDER BY acknowledged_at, id`)
      .all(patientId) as ConsentDto[];
  }

  Revoke(db: Db, id: string, now: string): void {
    db.prepare('UPDATE patient_consents SET revoked_at = ? WHERE id = ?').run(now, id);
  }

  HasActivePrivacyNotice(db: Db, patientId: string): boolean {
    return (
      db
        .prepare(
          `SELECT 1 FROM patient_consents WHERE patient_id = ? AND consent_type = 'privacy_notice'
           AND revoked_at IS NULL LIMIT 1`,
        )
        .get(patientId) !== undefined
    );
  }

  /** Patient ids (from the given set) that have an active privacy-notice acknowledgment. */
  FindAcknowledged(db: Db, patientIds: string[]): Set<string> {
    if (patientIds.length === 0) return new Set();
    const marks = patientIds.map(() => '?').join(', ');
    const rows = db
      .prepare(
        `SELECT DISTINCT patient_id AS patientId FROM patient_consents
         WHERE consent_type = 'privacy_notice' AND revoked_at IS NULL AND patient_id IN (${marks})`,
      )
      .all(...patientIds) as Array<{ patientId: string }>;
    return new Set(rows.map((row) => row.patientId));
  }
}
