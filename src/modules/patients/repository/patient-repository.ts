import type { BlindIndex, FieldCipher } from '../../../shared/crypto';
import type { Db } from '../../../shared/db';
import type {
  BloodGroup,
  PatientChanges,
  PatientFieldName,
  PatientFields,
  PatientRecord,
  Sex,
} from '../types/patient-types';
import { PhoneDigits } from '../validation/patient-rules';

/** Encrypted columns by API field name. The name is also the column suffix used in the AAD. */
const ENCRYPTED_COLUMNS: Record<string, string> = {
  firstName: 'first_name_enc',
  lastName: 'last_name_enc',
  birthDate: 'birth_date_enc',
  phone: 'phone_enc',
  email: 'email_enc',
  address: 'address_line_enc',
  city: 'city_enc',
  postalCode: 'postal_code_enc',
  emergencyContactName: 'emergency_contact_name_enc',
  emergencyContactPhone: 'emergency_contact_phone_enc',
  notes: 'notes_enc',
};

const PLAIN_COLUMNS: Record<string, string> = { sex: 'sex', state: 'state', bloodGroup: 'blood_group' };

const SELECT_COLUMNS = `id, mrn, first_name_enc AS firstNameEnc, last_name_enc AS lastNameEnc,
  birth_date_enc AS birthDateEnc, sex, phone_enc AS phoneEnc, email_enc AS emailEnc,
  address_line_enc AS addressEnc, city_enc AS cityEnc, state, postal_code_enc AS postalCodeEnc,
  emergency_contact_name_enc AS emergencyContactNameEnc,
  emergency_contact_phone_enc AS emergencyContactPhoneEnc, blood_group AS bloodGroup, notes_enc AS notesEnc,
  is_active AS isActive, deactivated_at AS deactivatedAt, deactivation_reason AS deactivationReasonEnc,
  created_at AS createdAt, created_by AS createdBy, updated_at AS updatedAt, updated_by AS updatedBy`;

type RawRow = Record<string, string | number | null>;

export interface NameAlternative {
  first?: string;
  lastPrefix?: string;
}

export type SearchCriteria =
  | { kind: 'mrn'; mrn: string }
  | { kind: 'birthDate'; birthDate: string }
  | { kind: 'phone'; phone: string }
  | { kind: 'name'; alternatives: NameAlternative[] };

export interface DuplicateProbe {
  lastName: string;
  birthDate: string;
  phone?: string | null;
}

/** Name fields of a search hit; enough to post-filter and sort without decrypting the rest of the record. */
export type NameCandidate = Pick<PatientRecord, 'id' | 'mrn' | 'firstName' | 'lastName'>;

export type ActiveFilter = 'true' | 'false' | 'all';

/** All SQL for the `patients` table. Encrypts PHI with AAD `patients.<column>.<rowId>` and maintains blind indexes. */
export class PatientRepository {
  constructor(
    private readonly cipher: FieldCipher,
    private readonly blind: BlindIndex,
  ) {}

  private Aad(column: string, id: string): string {
    return `patients.${column}.${id}`;
  }

  private Enc(value: string | null | undefined, column: string, id: string): string | null {
    return this.cipher.EncryptNullable(value, this.Aad(column, id));
  }

  private Dec(value: unknown, column: string, id: string): string | null {
    return this.cipher.DecryptNullable(value as string | null, this.Aad(column, id));
  }

  private Indexes(fields: Pick<PatientFields, 'firstName' | 'lastName' | 'birthDate' | 'phone'>) {
    const digits = fields.phone ? PhoneDigits(fields.phone) : null;
    return {
      first: this.blind.Compute('first_name', fields.firstName),
      last: this.blind.Compute('last_name', fields.lastName),
      prefix: this.blind.ComputePrefix('last_name_prefix', fields.lastName, 3),
      birth: this.blind.Compute('birth_date', fields.birthDate),
      phone: digits ? this.blind.Compute('phone', digits) : null,
    };
  }

  Insert(
    db: Db,
    input: { id: string; mrn: string; fields: PatientFields; actorId: string; now: string },
  ): void {
    const { id, mrn, fields, actorId, now } = input;
    const ix = this.Indexes(fields);
    const e = (value: string | null, column: string) => this.Enc(value, column, id);
    db.prepare(
      `INSERT INTO patients (id, mrn, first_name_enc, last_name_enc, birth_date_enc, sex, phone_enc, email_enc,
        address_line_enc, city_enc, state, postal_code_enc, emergency_contact_name_enc, emergency_contact_phone_enc,
        blood_group, notes_enc, first_name_bidx, last_name_bidx, last_name_prefix_bidx, birth_date_bidx, phone_bidx,
        is_active, created_at, created_by, updated_at, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
    ).run(
      id,
      mrn,
      e(fields.firstName, 'first_name_enc'),
      e(fields.lastName, 'last_name_enc'),
      e(fields.birthDate, 'birth_date_enc'),
      fields.sex,
      e(fields.phone, 'phone_enc'),
      e(fields.email, 'email_enc'),
      e(fields.address, 'address_line_enc'),
      e(fields.city, 'city_enc'),
      fields.state,
      e(fields.postalCode, 'postal_code_enc'),
      e(fields.emergencyContactName, 'emergency_contact_name_enc'),
      e(fields.emergencyContactPhone, 'emergency_contact_phone_enc'),
      fields.bloodGroup,
      e(fields.notes, 'notes_enc'),
      ix.first,
      ix.last,
      ix.prefix,
      ix.birth,
      ix.phone,
      now,
      actorId,
      now,
      actorId,
    );
  }

  /**
   * Writes the changed fields. `merged` is the full post-change record so blind indexes stay correct.
   * With `expectedUpdatedAt` the write only applies when nobody changed the row meanwhile (AC-PAT-003-3).
   */
  ApplyChanges(
    db: Db,
    input: {
      id: string;
      changes: PatientChanges;
      merged: PatientFields;
      actorId: string;
      now: string;
      expectedUpdatedAt?: string;
    },
  ): boolean {
    const { id, changes, merged, actorId, now, expectedUpdatedAt } = input;
    const sets: string[] = [];
    const values: Array<string | number | null> = [];
    for (const name of Object.keys(changes) as PatientFieldName[]) {
      const encrypted = ENCRYPTED_COLUMNS[name];
      const plain = PLAIN_COLUMNS[name];
      const value = changes[name] as string | null;
      if (encrypted) {
        sets.push(`${encrypted} = ?`);
        values.push(this.Enc(value, encrypted, id));
      } else if (plain) {
        sets.push(`${plain} = ?`);
        values.push(value);
      }
    }
    const ix = this.Indexes(merged);
    sets.push(
      'first_name_bidx = ?',
      'last_name_bidx = ?',
      'last_name_prefix_bidx = ?',
      'birth_date_bidx = ?',
    );
    sets.push('phone_bidx = ?', 'updated_at = ?', 'updated_by = ?');
    values.push(ix.first, ix.last, ix.prefix, ix.birth, ix.phone, now, actorId, id);
    let sql = `UPDATE patients SET ${sets.join(', ')} WHERE id = ?`;
    if (expectedUpdatedAt !== undefined) {
      sql += ' AND updated_at = ?';
      values.push(expectedUpdatedAt);
    }
    return db.prepare(sql).run(...values).changes === 1;
  }

  SetActive(
    db: Db,
    input: { id: string; active: boolean; reason: string | null; actorId: string; now: string },
  ): void {
    const { id, active, reason, actorId, now } = input;
    db.prepare(
      `UPDATE patients SET is_active = ?, deactivated_at = ?, deactivation_reason = ?, updated_at = ?, updated_by = ?
       WHERE id = ?`,
    ).run(
      active ? 1 : 0,
      active ? null : now,
      active ? null : this.Enc(reason, 'deactivation_reason', id),
      now,
      actorId,
      id,
    );
  }

  FindById(db: Db, id: string): PatientRecord | undefined {
    const row = db.prepare(`SELECT ${SELECT_COLUMNS} FROM patients WHERE id = ?`).get(id) as
      RawRow | undefined;
    return row ? this.ToRecord(row) : undefined;
  }

  FindExistence(db: Db, id: string): { exists: boolean; isActive: boolean } {
    const row = db.prepare('SELECT is_active AS isActive FROM patients WHERE id = ?').get(id) as
      { isActive: number } | undefined;
    return { exists: row !== undefined, isActive: row?.isActive === 1 };
  }

  ListPage(
    db: Db,
    active: ActiveFilter,
    limit: number,
    offset: number,
  ): { rows: PatientRecord[]; total: number } {
    const filter = active === 'all' ? '' : 'WHERE is_active = ?';
    const args = active === 'all' ? [] : [active === 'true' ? 1 : 0];
    const total = (db.prepare(`SELECT COUNT(*) AS n FROM patients ${filter}`).get(...args) as { n: number })
      .n;
    const rows = db
      .prepare(`SELECT ${SELECT_COLUMNS} FROM patients ${filter} ORDER BY mrn LIMIT ? OFFSET ?`)
      .all(...args, limit, offset) as RawRow[];
    return { rows: rows.map((row) => this.ToRecord(row)), total };
  }

  private SearchWhere(criteria: SearchCriteria, active: ActiveFilter): { where: string; args: Array<string | number> } {
    const { clause, args } = this.BuildClause(criteria);
    const activeClause = active === 'all' ? '' : ' AND is_active = ?';
    const activeArgs = active === 'all' ? [] : [active === 'true' ? 1 : 0];
    return { where: `(${clause})${activeClause}`, args: [...args, ...activeArgs] };
  }

  /** One page of an exact-match search (MRN, birth date, phone): COUNT in SQL, only the page is decrypted. */
  SearchPage(
    db: Db,
    criteria: SearchCriteria,
    active: ActiveFilter,
    limit: number,
    offset: number,
  ): { rows: PatientRecord[]; total: number } {
    const { where, args } = this.SearchWhere(criteria, active);
    const total = (db.prepare(`SELECT COUNT(*) AS n FROM patients WHERE ${where}`).get(...args) as { n: number }).n;
    const rows = db
      .prepare(`SELECT ${SELECT_COLUMNS} FROM patients WHERE ${where} ORDER BY mrn LIMIT ? OFFSET ?`)
      .all(...args, limit, offset) as RawRow[];
    return { rows: rows.map((row) => this.ToRecord(row)), total };
  }

  /**
   * Name search candidates: the 3-character last-name bucket and first-name blind indexes narrow the rows in SQL;
   * only the two name columns are decrypted (not the whole record) so the caller can post-filter and sort.
   */
  SearchNameCandidates(db: Db, criteria: SearchCriteria, active: ActiveFilter): NameCandidate[] {
    const { where, args } = this.SearchWhere(criteria, active);
    const rows = db
      .prepare(
        `SELECT id, mrn, first_name_enc AS firstNameEnc, last_name_enc AS lastNameEnc
         FROM patients WHERE ${where} ORDER BY mrn`,
      )
      .all(...args) as RawRow[];
    return rows.map((row) => {
      const id = row.id as string;
      return {
        id,
        mrn: row.mrn as string,
        firstName: this.Dec(row.firstNameEnc, 'first_name_enc', id) as string,
        lastName: this.Dec(row.lastNameEnc, 'last_name_enc', id) as string,
      };
    });
  }

  /** Full records for the given ids, in the order of `ids` (used to build one result page). */
  FindByIds(db: Db, ids: readonly string[]): PatientRecord[] {
    if (ids.length === 0) return [];
    const marks = ids.map(() => '?').join(',');
    const rows = db.prepare(`SELECT ${SELECT_COLUMNS} FROM patients WHERE id IN (${marks})`).all(...ids) as RawRow[];
    const byId = new Map(rows.map((row) => [row.id as string, this.ToRecord(row)]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  /** Same last name + date of birth, or same phone (BR-PAT-04). Includes inactive patients. */
  FindDuplicateCandidates(
    db: Db,
    probe: DuplicateProbe,
  ): Array<{ record: PatientRecord; reasons: Array<'nameAndBirthDate' | 'phone'> }> {
    const last = this.blind.Compute('last_name', probe.lastName);
    const birth = this.blind.Compute('birth_date', probe.birthDate);
    const digits = probe.phone ? PhoneDigits(probe.phone) : null;
    const phone = digits ? this.blind.Compute('phone', digits) : null;
    const rows = db
      .prepare(
        `SELECT ${SELECT_COLUMNS}, (last_name_bidx = ? AND birth_date_bidx = ?) AS byName,
           (phone_bidx IS NOT NULL AND phone_bidx = ?) AS byPhone
         FROM patients
         WHERE (last_name_bidx = ? AND birth_date_bidx = ?) OR (phone_bidx IS NOT NULL AND phone_bidx = ?)
         ORDER BY mrn`,
      )
      .all(last, birth, phone, last, birth, phone) as RawRow[];
    return rows.map((row) => ({
      record: this.ToRecord(row),
      reasons: [
        ...(row.byName === 1 ? (['nameAndBirthDate'] as const) : []),
        ...(row.byPhone === 1 ? (['phone'] as const) : []),
      ],
    }));
  }

  /** True when an index row exists for these identifying fields (used by idempotent seeding). */
  ExistsByIdentity(db: Db, fields: Pick<PatientFields, 'firstName' | 'lastName' | 'birthDate'>): boolean {
    const row = db
      .prepare(
        'SELECT 1 FROM patients WHERE first_name_bidx = ? AND last_name_bidx = ? AND birth_date_bidx = ?',
      )
      .get(
        this.blind.Compute('first_name', fields.firstName),
        this.blind.Compute('last_name', fields.lastName),
        this.blind.Compute('birth_date', fields.birthDate),
      );
    return row !== undefined;
  }

  private BuildClause(criteria: SearchCriteria): { clause: string; args: string[] } {
    if (criteria.kind === 'mrn') return { clause: 'mrn = ?', args: [criteria.mrn] };
    if (criteria.kind === 'birthDate') {
      return { clause: 'birth_date_bidx = ?', args: [this.blind.Compute('birth_date', criteria.birthDate)] };
    }
    if (criteria.kind === 'phone') {
      return { clause: 'phone_bidx = ?', args: [this.blind.Compute('phone', criteria.phone)] };
    }
    const clauses: string[] = [];
    const args: string[] = [];
    for (const alt of criteria.alternatives) {
      const parts: string[] = [];
      if (alt.first !== undefined) {
        parts.push('first_name_bidx = ?');
        args.push(this.blind.Compute('first_name', alt.first));
      }
      if (alt.lastPrefix !== undefined) {
        parts.push('last_name_prefix_bidx = ?');
        args.push(this.blind.ComputePrefix('last_name_prefix', alt.lastPrefix, 3));
      }
      clauses.push(`(${parts.join(' AND ')})`);
    }
    return { clause: clauses.join(' OR '), args };
  }

  private ToRecord(row: RawRow): PatientRecord {
    const id = row.id as string;
    const dec = (value: unknown, column: string) => this.Dec(value, column, id);
    return {
      id,
      mrn: row.mrn as string,
      firstName: dec(row.firstNameEnc, 'first_name_enc') as string,
      lastName: dec(row.lastNameEnc, 'last_name_enc') as string,
      birthDate: dec(row.birthDateEnc, 'birth_date_enc') as string,
      sex: row.sex as Sex,
      phone: dec(row.phoneEnc, 'phone_enc'),
      email: dec(row.emailEnc, 'email_enc'),
      address: dec(row.addressEnc, 'address_line_enc'),
      city: dec(row.cityEnc, 'city_enc'),
      state: (row.state as string | null) ?? null,
      postalCode: dec(row.postalCodeEnc, 'postal_code_enc'),
      emergencyContactName: dec(row.emergencyContactNameEnc, 'emergency_contact_name_enc'),
      emergencyContactPhone: dec(row.emergencyContactPhoneEnc, 'emergency_contact_phone_enc'),
      bloodGroup: (row.bloodGroup as BloodGroup | null) ?? null,
      notes: dec(row.notesEnc, 'notes_enc'),
      isActive: row.isActive === 1,
      deactivatedAt: (row.deactivatedAt as string | null) ?? null,
      deactivationReason: dec(row.deactivationReasonEnc, 'deactivation_reason'),
      createdAt: row.createdAt as string,
      createdBy: row.createdBy as string,
      updatedAt: row.updatedAt as string,
      updatedBy: row.updatedBy as string,
    };
  }
}
