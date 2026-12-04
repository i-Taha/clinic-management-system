import { beforeEach, describe, expect, it } from 'vitest';
import { As, Register } from './helpers/api-helpers';
import { CreateTestKit, type TestKit } from './helpers/test-kit';

let kit: TestKit;
beforeEach(() => {
  kit = CreateTestKit();
});

describe('US-PAT-003 edit with change history', () => {
  it('TC-PAT-010: stores the change and history lists field NAME, user and time (never values)', async () => {
    const { id } = await Register(kit);
    kit.published.length = 0;
    const response = await As(kit, 'nurse')
      .patch(`/patients/${id}`)
      .send({ phone: '202-555-0199', address: '2 New Road', reason: 'patient moved' });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ phone: '202-555-0199', address: '2 New Road' });
    expect(kit.published).toEqual([{ name: 'PatientUpdated', payload: { patientId: id } }]);

    const history = await As(kit, 'receptionist').get(`/patients/${id}/history`);
    expect(history.status).toBe(200);
    expect(history.body.data.map((entry: { fieldName: string }) => entry.fieldName).sort()).toEqual([
      'address',
      'phone',
    ]);
    expect(history.body.data[0]).toMatchObject({ changedBy: 'user-nurse', reason: 'patient moved' });
    expect(history.body.data[0].changedAt).toBe('2026-11-14T10:00:00.000Z');
    expect(history.text).not.toContain('202-555-0199');
    expect(history.text).not.toContain('2 New Road');

    const rows = kit.db
      .prepare(
        'SELECT old_value_enc AS oldValueEnc, new_value_enc AS newValueEnc, reason FROM patient_change_history',
      )
      .all() as Array<{
      oldValueEnc: string | null;
      newValueEnc: string | null;
      reason: string;
    }>;
    expect(rows.every((row) => row.oldValueEnc === null && row.newValueEnc === null)).toBe(true);
    expect(rows.every((row) => !row.reason.includes('moved'))).toBe(true);

    const update = kit.audits.find((entry) => entry.event.action === 'patient.update');
    expect(update?.event.summary).toBe('fields=phone,address');
    expect(update?.inTransaction).toBe(true);
    expect(JSON.stringify(update?.event)).not.toContain('2 New Road');
  });

  it('re-indexes the blind indexes so a new phone/last name is searchable and the old one is not', async () => {
    const { id } = await Register(kit);
    await As(kit, 'receptionist')
      .patch(`/patients/${id}`)
      .send({ phone: '202-555-0155', lastName: 'Zimmer' });
    expect((await As(kit, 'receptionist').get('/patients?q=202-555-0155')).body.data).toHaveLength(1);
    expect((await As(kit, 'receptionist').get('/patients?q=202-555-0142')).body.data).toHaveLength(0);
    expect((await As(kit, 'receptionist').get('/patients?q=Zimmer')).body.data).toHaveLength(1);
    expect((await As(kit, 'receptionist').get('/patients?q=Anderson')).body.data).toHaveLength(0);
  });

  it('can clear optional fields with null or an empty string', async () => {
    const { id } = await Register(kit);
    const response = await As(kit, 'receptionist').patch(`/patients/${id}`).send({ email: '', notes: null });
    expect(response.body.data.email).toBeNull();
    expect(response.body.data.notes).toBeNull();
  });

  it('writes no history, event or audit row when nothing actually changed', async () => {
    const { id } = await Register(kit);
    kit.published.length = 0;
    const before = kit.audits.length;
    const response = await As(kit, 'receptionist').patch(`/patients/${id}`).send({ firstName: 'Amelia' });
    expect(response.status).toBe(200);
    expect(kit.published).toEqual([]);
    expect(kit.audits.length).toBe(before);
  });

  it('TC-PAT-011 TC-PAT-029: MRN is read-only (unknown key rejected) and invalid edits leave data unchanged (AC-003-2)', async () => {
    const { id, mrn } = await Register(kit);
    expect((await As(kit, 'receptionist').patch(`/patients/${id}`).send({ mrn: 'MRN-000099' })).status).toBe(
      400,
    );
    const bad = await As(kit, 'receptionist').patch(`/patients/${id}`).send({ phone: '123' });
    expect(bad.status).toBe(400);
    const current = await As(kit, 'receptionist').get(`/patients/${id}`);
    expect(current.body.data).toMatchObject({ mrn, phone: '202-555-0142' });
  });

  it('applies the date-of-birth rules on edit', async () => {
    const { id } = await Register(kit);
    const response = await As(kit, 'receptionist').patch(`/patients/${id}`).send({ birthDate: '2027-01-01' });
    expect(response.status).toBe(400);
    expect(response.body.error.fieldErrors.birthDate[0]).toMatch(/future/);
  });

  it('rejects an empty patch', async () => {
    const { id } = await Register(kit);
    expect((await As(kit, 'receptionist').patch(`/patients/${id}`).send({})).status).toBe(400);
    expect(
      (await As(kit, 'receptionist').patch(`/patients/${id}`).send({ reason: 'only a reason' })).status,
    ).toBe(400);
  });

  it('AC-003-3: a stale edit is refused with a conflict and nothing is overwritten (TC-PAT-030)', async () => {
    const { id } = await Register(kit);
    const opened = await As(kit, 'nurse').get(`/patients/${id}`);
    const staleToken = opened.body.data.updatedAt as string;
    kit.clock.Advance(5000);
    await As(kit, 'receptionist').patch(`/patients/${id}`).send({ city: 'First Edit' });
    kit.clock.Advance(5000);
    const stale = await As(kit, 'nurse')
      .patch(`/patients/${id}`)
      .send({ city: 'Second Edit', expectedUpdatedAt: staleToken });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('CONFLICT');
    expect((await As(kit, 'nurse').get(`/patients/${id}`)).body.data.city).toBe('First Edit');
  });

  it('accepts an edit that carries the current updatedAt', async () => {
    const { id } = await Register(kit);
    const token = (await As(kit, 'nurse').get(`/patients/${id}`)).body.data.updatedAt as string;
    kit.clock.Advance(1000);
    const ok = await As(kit, 'nurse')
      .patch(`/patients/${id}`)
      .send({ city: 'Fresh', expectedUpdatedAt: token });
    expect(ok.status).toBe(200);
  });

  it('returns 404 when editing an unknown patient', async () => {
    const response = await As(kit, 'nurse')
      .patch('/patients/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10')
      .send({ city: 'X' });
    expect(response.status).toBe(404);
  });

  it('history of an unknown patient is 404 and reads are audited', async () => {
    const { id } = await Register(kit);
    expect(
      (await As(kit, 'doctor').get('/patients/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10/history')).status,
    ).toBe(404);
    await As(kit, 'doctor').get(`/patients/${id}/history`);
    expect(kit.audits.some((entry) => entry.event.action === 'patient.history.read')).toBe(true);
  });
});

describe('US-PAT-006 deactivate / reactivate (soft)', () => {
  it('TC-PAT-020: admin deactivates then reactivates; data preserved, events and audit emitted', async () => {
    const { id } = await Register(kit);
    kit.published.length = 0;
    const off = await As(kit, 'admin').post(`/patients/${id}/deactivate`).send({ reason: 'Left the area' });
    expect(off.status).toBe(200);
    expect(off.body.data.isActive).toBe(false);
    const row = kit.db
      .prepare(
        'SELECT first_name_enc AS firstNameEnc, deactivation_reason AS deactivationReason, deactivated_at AS deactivatedAt FROM patients WHERE id = ?',
      )
      .get(id) as Record<string, string>;
    expect(row.firstNameEnc).toMatch(/^v1\./);
    expect(row.deactivationReason).not.toContain('Left');
    expect(row.deactivatedAt).toBe('2026-11-14T10:00:00.000Z');

    const on = await As(kit, 'admin').post(`/patients/${id}/reactivate`).send({});
    expect(on.body.data.isActive).toBe(true);
    expect(kit.published.map((event) => event.name)).toEqual(['PatientDeactivated', 'PatientReactivated']);
    const actions = kit.audits.map((entry) => entry.event.action);
    expect(actions).toEqual(expect.arrayContaining(['patient.deactivate', 'patient.reactivate']));
    const fields = kit.db.prepare('SELECT field_name AS fieldName FROM patient_change_history').all();
    expect(fields).toEqual([{ fieldName: 'isActive' }, { fieldName: 'isActive' }]);
  });

  it('requires a reason to deactivate', async () => {
    const { id } = await Register(kit);
    expect((await As(kit, 'admin').post(`/patients/${id}/deactivate`).send({})).status).toBe(400);
    expect((await As(kit, 'admin').post(`/patients/${id}/deactivate`).send({ reason: 'abc' })).status).toBe(
      400,
    );
  });

  it('TC-PAT-034: deactivation is blocked while future appointments exist (AC-006-3, check registered by APT)', async () => {
    const { id } = await Register(kit);
    const services = (await import('..')).RegisterFutureAppointmentCheck;
    services(() => true);
    const blocked = await As(kit, 'admin').post(`/patients/${id}/deactivate`).send({ reason: 'moving away' });
    expect(blocked.status).toBe(422);
    expect(blocked.body.error).toMatchObject({ code: 'BUSINESS_RULE_VIOLATION', rule: 'BR-PAT-05' });
    expect((await As(kit, 'admin').get(`/patients/${id}`)).body.data.isActive).toBe(true);
    services(() => false);
  });

  it('rejects deactivating an inactive patient and reactivating an active one (INVALID_STATE)', async () => {
    const { id } = await Register(kit);
    const again = await As(kit, 'admin').post(`/patients/${id}/reactivate`).send({});
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_STATE');
    await As(kit, 'admin').post(`/patients/${id}/deactivate`).send({ reason: 'moved away' });
    expect(
      (await As(kit, 'admin').post(`/patients/${id}/deactivate`).send({ reason: 'moved away' })).status,
    ).toBe(409);
  });

  it('TC-PAT-022: there is no delete route (404) and the database refuses a hard delete (G-07)', async () => {
    const { id } = await Register(kit);
    expect((await As(kit, 'admin').del(`/patients/${id}`)).status).toBe(404);
    expect(() => kit.db.prepare('DELETE FROM patients WHERE id = ?').run(id)).toThrow(/cannot be deleted/);
  });

  it('404 for an unknown patient', async () => {
    const response = await As(kit, 'admin')
      .post('/patients/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10/deactivate')
      .send({ reason: 'moved away' });
    expect(response.status).toBe(404);
  });
});
