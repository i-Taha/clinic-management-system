import { beforeEach, describe, expect, it } from 'vitest';
import { As, Register } from './helpers/api-helpers';
import { CreateTestKit, ValidPatient, type TestKit } from './helpers/test-kit';

let kit: TestKit;
beforeEach(() => {
  kit = CreateTestKit();
});

describe('US-PAT-001 register patient', () => {
  it('TC-PAT-001: creates a patient with an automatic MRN, audits and publishes the event (IDs only)', async () => {
    const response = await As(kit, 'receptionist').post('/patients').send(ValidPatient());
    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.mrn).toBe('MRN-000001');
    expect(response.body.data).toMatchObject({
      firstName: 'Amelia',
      phone: '202-555-0142',
      state: 'CA',
      view: 'full',
    });

    const create = kit.audits.find((entry) => entry.event.action === 'patient.create');
    expect(create?.event.entityId).toBe(response.body.data.id);
    expect(create?.inTransaction).toBe(true);
    expect(JSON.stringify(create?.event)).not.toContain('Amelia');
    expect(kit.published).toEqual([
      { name: 'PatientRegistered', payload: { patientId: response.body.data.id } },
    ]);
  });

  it('TC-PAT-005: MRNs are distinct and sequential', async () => {
    const first = await Register(kit);
    const second = await Register(kit, { lastName: 'Bennett', phone: '202-555-0150' });
    const third = await Register(kit, { lastName: 'Carter', phone: '202-555-0151' });
    expect([first.mrn, second.mrn, third.mrn]).toEqual(['MRN-000001', 'MRN-000002', 'MRN-000003']);
  });

  it('TC-PAT-002: missing required fields give field-level errors and save nothing', async () => {
    const response = await As(kit, 'receptionist').post('/patients').send({ firstName: 'Amelia' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(response.body.error.fieldErrors).sort()).toEqual([
      'birthDate',
      'lastName',
      'phone',
      'sex',
    ]);
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 0 });
  });

  it('TC-PAT-003/004: rejects bad phone and email formats', async () => {
    const phone = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ phone: '12345' }));
    expect(phone.body.error.fieldErrors.phone).toEqual(['Enter a valid 10-digit US phone number']);
    const email = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ email: 'not-an-email' }));
    expect(email.body.error.fieldErrors.email).toEqual(['Enter a valid email address']);
  });

  it('TC-PAT-004 boundaries: DOB today accepted; tomorrow and 121 years ago rejected (G-11)', async () => {
    const today = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ birthDate: '2026-11-14' }));
    expect(today.status).toBe(201);
    const tomorrow = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ birthDate: '2026-11-15', lastName: 'Future', phone: '202-555-0160' }));
    expect(tomorrow.status).toBe(400);
    expect(tomorrow.body.error.fieldErrors.birthDate[0]).toMatch(/future/);
    const old = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ birthDate: '1905-11-14', lastName: 'Old', phone: '202-555-0161' }));
    expect(old.status).toBe(400);
    expect(old.body.error.fieldErrors.birthDate[0]).toMatch(/120/);
  });

  it('rejects unknown keys, including an attempt to set the MRN (strict schema)', async () => {
    const response = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ mrn: 'MRN-999999' }));
    expect(response.status).toBe(400);
  });

  it('G-02: PHI columns are encrypted at rest (raw DB values are not plaintext) (TC-SET-014)', async () => {
    const { id } = await Register(kit);
    const raw = kit.db.prepare('SELECT * FROM patients WHERE id = ?').get(id) as Record<string, unknown>;
    const encrypted = [
      'first_name_enc',
      'last_name_enc',
      'birth_date_enc',
      'phone_enc',
      'email_enc',
      'address_line_enc',
      'city_enc',
      'postal_code_enc',
      'emergency_contact_name_enc',
      'emergency_contact_phone_enc',
      'notes_enc',
    ];
    for (const column of encrypted) {
      expect(String(raw[column])).toMatch(/^v1\.k1\./);
    }
    const dump = JSON.stringify(raw);
    for (const secret of ['Amelia', 'Anderson', '1990-05-17', '555-0142', 'example.com', 'Example Street']) {
      expect(dump).not.toContain(secret);
    }
    expect(String(raw['last_name_bidx'])).toMatch(/^[0-9a-f]{64}$/);
  });

  it('ciphertext is bound to its row and column (AAD): swapping columns fails to decrypt', async () => {
    const { id } = await Register(kit);
    const raw = kit.db
      .prepare(
        'SELECT first_name_enc AS firstNameEnc, last_name_enc AS lastNameEnc FROM patients WHERE id = ?',
      )
      .get(id) as {
      firstNameEnc: string;
      lastNameEnc: string;
    };
    expect(() => kit.cipher.Decrypt(raw.firstNameEnc, `patients.last_name_enc.${id}`)).toThrow();
    expect(kit.cipher.Decrypt(raw.firstNameEnc, `patients.first_name_enc.${id}`)).toBe('Amelia');
  });

  it('records the privacy notice acknowledgment given at registration (TC-PAT-023)', async () => {
    const response = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ privacyNoticeAck: { documentVersion: 'v-test', method: 'in_person' } }));
    expect(response.body.data.privacyNoticeAcknowledged).toBe(true);
  });

  it('rolls back everything (including the MRN counter) when the audit write fails', async () => {
    kit.ctx.ports.audit.Record = () => {
      throw new Error('audit down');
    };
    const response = await As(kit, 'receptionist').post('/patients').send(ValidPatient());
    expect(response.status).toBe(500);
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 0 });
    expect(kit.db.prepare("SELECT COUNT(*) AS n FROM counters WHERE name = 'mrn'").get()).toEqual({ n: 0 });
    expect(kit.published).toEqual([]);
  });
});

describe('US-PAT-004 duplicate detection', () => {
  it('TC-PAT-013: same last name + DOB warns with masked/possible matches (409 DUPLICATE_PATIENT)', async () => {
    const existing = await Register(kit);
    const response = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ firstName: 'Amy', phone: '202-555-0199' }));
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUPLICATE_PATIENT');
    expect(response.body.error.matches).toHaveLength(1);
    expect(response.body.error.matches[0]).toMatchObject({
      reasons: ['nameAndBirthDate'],
      patient: { id: existing.id },
    });
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM patients').get()).toEqual({ n: 1 });
  });

  it('matches on phone as well', async () => {
    await Register(kit);
    const response = await As(kit, 'receptionist')
      .post('/patients/duplicate-check')
      .send({ firstName: 'Zoe', lastName: 'Different', birthDate: '2001-01-01', phone: '(202) 555-0142' });
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].reasons).toEqual(['phone']);
  });

  it('TC-PAT-014/015: no warning when nothing matches or the DOB differs (TC-PAT-031)', async () => {
    await Register(kit);
    const different = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ birthDate: '1991-05-17', phone: '202-555-0171' }));
    expect(different.status).toBe(201);
    const check = await As(kit, 'receptionist')
      .post('/patients/duplicate-check')
      .send({ firstName: 'Nobody', lastName: 'Matching', birthDate: '1970-01-01' });
    expect(check.body.data).toEqual([]);
  });

  it('TC-PAT-015: continuing requires a reason; the reason is stored (encrypted) and audited', async () => {
    await Register(kit);
    const body = ValidPatient({ phone: '202-555-0199', confirmNotDuplicate: true });
    const missing = await As(kit, 'receptionist').post('/patients').send(body);
    expect(missing.status).toBe(400);
    expect(missing.body.error.fieldErrors.duplicateReason).toBeDefined();

    const ok = await As(kit, 'receptionist')
      .post('/patients')
      .send({ ...body, duplicateReason: 'Twins with the same name' });
    expect(ok.status).toBe(201);
    const audit = kit.audits.find((entry) => entry.event.action === 'patient.duplicate_override');
    expect(audit?.event.reason).toBe('Twins with the same name');
    const history = kit.db
      .prepare('SELECT field_name AS fieldName, reason FROM patient_change_history')
      .get() as {
      fieldName: string;
      reason: string;
    };
    expect(history.fieldName).toBe('duplicateOverride');
    expect(history.reason).not.toContain('Twins');
  });

  it('also detects duplicates among deactivated patients', async () => {
    const existing = await Register(kit);
    await As(kit, 'admin').post(`/patients/${existing.id}/deactivate`).send({ reason: 'moved away' });
    const response = await As(kit, 'receptionist')
      .post('/patients')
      .send(ValidPatient({ phone: '202-555-0188' }));
    expect(response.status).toBe(409);
  });
});
