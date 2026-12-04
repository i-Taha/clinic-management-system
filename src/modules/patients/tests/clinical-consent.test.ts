import { beforeEach, describe, expect, it } from 'vitest';
import { As, Register, type RegisteredPatient } from './helpers/api-helpers';
import { CreateTestKit, type TestKit } from './helpers/test-kit';

let kit: TestKit;
let patient: RegisteredPatient;
beforeEach(async () => {
  kit = CreateTestKit();
  patient = await Register(kit);
});

describe('US-PAT-005 allergies', () => {
  it('TC-PAT-016: adds a free-text allergy, encrypted at rest and audited (no allergen in the audit)', async () => {
    const response = await As(kit, 'nurse')
      .post(`/patients/${patient.id}/allergies`)
      .send({ allergen: 'Sample allergen X', reaction: 'Sample reaction', severity: 'moderate' });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      allergen: 'Sample allergen X',
      severity: 'moderate',
      status: 'active',
    });

    const raw = kit.db
      .prepare('SELECT allergen_enc AS allergenEnc, reaction_enc AS reactionEnc FROM patient_allergies')
      .get() as Record<string, string>;
    expect(raw.allergenEnc).toMatch(/^v1\./);
    expect(JSON.stringify(raw)).not.toContain('Sample');
    const audit = kit.audits.find((entry) => entry.event.action === 'allergy.create');
    expect(audit?.inTransaction).toBe(true);
    expect(JSON.stringify(audit?.event)).not.toContain('Sample');

    const list = await As(kit, 'pharmacist').get(`/patients/${patient.id}/allergies`);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.meta.allergyStatus).toBe('recorded');
  });

  it('TC-PAT-018/AC-005-3: empty substance and over-length text are rejected with field errors (boundary)', async () => {
    const empty = await As(kit, 'doctor').post(`/patients/${patient.id}/allergies`).send({ allergen: '  ' });
    expect(empty.status).toBe(400);
    expect(empty.body.error.fieldErrors.allergen).toBeDefined();
    const none = await As(kit, 'doctor').post(`/patients/${patient.id}/allergies`).send({});
    expect(none.body.error.fieldErrors.allergen).toEqual(['Substance is required']);
    const max = await As(kit, 'doctor')
      .post(`/patients/${patient.id}/allergies`)
      .send({ allergen: 'a'.repeat(100), reaction: 'r'.repeat(200) });
    expect(max.status).toBe(201);
    const over = await As(kit, 'doctor')
      .post(`/patients/${patient.id}/allergies`)
      .send({ allergen: 'b'.repeat(101) });
    expect(over.status).toBe(400);
    const overReaction = await As(kit, 'doctor')
      .post(`/patients/${patient.id}/allergies`)
      .send({ allergen: 'c', reaction: 'r'.repeat(201) });
    expect(overReaction.status).toBe(400);
  });

  it('TC-PAT-017: a duplicate active allergy is rejected (case-insensitive)', async () => {
    await As(kit, 'doctor').post(`/patients/${patient.id}/allergies`).send({ allergen: 'Sample Allergen' });
    const again = await As(kit, 'doctor')
      .post(`/patients/${patient.id}/allergies`)
      .send({ allergen: ' sample allergen ' });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('DUPLICATE_ALLERGY');
  });

  it('AC-005-2: "No known allergies" is an explicit, separate status and yields to a real allergy (TC-PAT-032)', async () => {
    expect((await As(kit, 'nurse').get(`/patients/${patient.id}/allergies`)).body.meta.allergyStatus).toBe(
      'unknown',
    );
    const nka = await As(kit, 'nurse')
      .post(`/patients/${patient.id}/allergies`)
      .send({ noKnownAllergies: true });
    expect(nka.status).toBe(201);
    expect(nka.body.data.isNoKnownAllergies).toBe(true);
    expect((await As(kit, 'nurse').get(`/patients/${patient.id}/allergies`)).body.meta.allergyStatus).toBe(
      'none_known',
    );
    expect(
      (await As(kit, 'nurse').post(`/patients/${patient.id}/allergies`).send({ noKnownAllergies: true }))
        .status,
    ).toBe(409);

    await As(kit, 'nurse').post(`/patients/${patient.id}/allergies`).send({ allergen: 'Sample thing' });
    const list = await As(kit, 'nurse').get(`/patients/${patient.id}/allergies`);
    expect(list.body.meta.allergyStatus).toBe('recorded');
    expect(
      list.body.data.find((item: { isNoKnownAllergies: boolean }) => item.isNoKnownAllergies).status,
    ).toBe('resolved');
    const blocked = await As(kit, 'nurse')
      .post(`/patients/${patient.id}/allergies`)
      .send({ noKnownAllergies: true });
    expect(blocked.status).toBe(409);
  });

  it('rejects mixing noKnownAllergies with an allergen and the reserved marker text', async () => {
    const mixed = await As(kit, 'nurse')
      .post(`/patients/${patient.id}/allergies`)
      .send({ noKnownAllergies: true, allergen: 'x' });
    expect(mixed.status).toBe(400);
    const marker = await As(kit, 'nurse')
      .post(`/patients/${patient.id}/allergies`)
      .send({ allergen: 'NO_KNOWN_ALLERGIES' });
    expect(marker.status).toBe(400);
  });

  it('TC-PAT-019/AC-005-4: removing is a soft change (resolved) and the row stays in the list and DB', async () => {
    const created = await As(kit, 'nurse')
      .post(`/patients/${patient.id}/allergies`)
      .send({ allergen: 'Sample Z' });
    const allergyId = created.body.data.id as string;
    const resolved = await As(kit, 'nurse')
      .patch(`/patients/${patient.id}/allergies/${allergyId}`)
      .send({ status: 'resolved' });
    expect(resolved.body.data.status).toBe('resolved');
    expect(kit.db.prepare('SELECT COUNT(*) AS n FROM patient_allergies').get()).toEqual({ n: 1 });
    const list = await As(kit, 'nurse').get(`/patients/${patient.id}/allergies`);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.meta.allergyStatus).toBe('unknown');
    expect(kit.audits.some((entry) => entry.event.action === 'allergy.update')).toBe(true);
    const reactivated = await As(kit, 'nurse')
      .patch(`/patients/${patient.id}/allergies/${allergyId}`)
      .send({ status: 'active' });
    expect(reactivated.status).toBe(200);
  });

  it('refuses to reactivate a resolved allergy when an identical one is active', async () => {
    const first = await As(kit, 'nurse').post(`/patients/${patient.id}/allergies`).send({ allergen: 'Dup' });
    await As(kit, 'nurse')
      .patch(`/patients/${patient.id}/allergies/${first.body.data.id}`)
      .send({ status: 'resolved' });
    await As(kit, 'nurse').post(`/patients/${patient.id}/allergies`).send({ allergen: 'Dup' });
    const response = await As(kit, 'nurse')
      .patch(`/patients/${patient.id}/allergies/${first.body.data.id}`)
      .send({ status: 'active' });
    expect(response.status).toBe(409);
  });

  it('404 for unknown allergy, unknown patient, and an allergy of another patient', async () => {
    const other = await Register(kit, { lastName: 'Other', phone: '202-555-0190' });
    const created = await As(kit, 'nurse')
      .post(`/patients/${other.id}/allergies`)
      .send({ allergen: 'Theirs' });
    const wrong = await As(kit, 'nurse')
      .patch(`/patients/${patient.id}/allergies/${created.body.data.id}`)
      .send({ status: 'resolved' });
    expect(wrong.status).toBe(404);
    expect(
      (await As(kit, 'nurse').get('/patients/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10/allergies')).status,
    ).toBe(404);
    expect(
      (
        await As(kit, 'nurse')
          .post('/patients/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10/allergies')
          .send({ allergen: 'x' })
      ).status,
    ).toBe(404);
  });
});

describe('US-PAT-005 chronic conditions', () => {
  it('adds, lists, resolves; encrypted at rest; duplicate and future onset rejected', async () => {
    const created = await As(kit, 'doctor')
      .post(`/patients/${patient.id}/conditions`)
      .send({ condition: 'Sample condition A', onsetYear: 2015 });
    expect(created.status).toBe(201);
    expect(kit.db.prepare('SELECT condition_enc AS conditionEnc FROM patient_conditions').get()).toEqual({
      conditionEnc: expect.stringMatching(/^v1\./),
    });
    expect(
      (
        await As(kit, 'doctor')
          .post(`/patients/${patient.id}/conditions`)
          .send({ condition: 'sample condition a' })
      ).status,
    ).toBe(409);
    const future = await As(kit, 'doctor')
      .post(`/patients/${patient.id}/conditions`)
      .send({ condition: 'B', onsetYear: 2027 });
    expect(future.body.error.fieldErrors.onsetYear).toBeDefined();
    expect(
      (
        await As(kit, 'doctor')
          .post(`/patients/${patient.id}/conditions`)
          .send({ condition: 'B', onsetYear: 1899 })
      ).status,
    ).toBe(400);
    expect(
      (await As(kit, 'doctor').post(`/patients/${patient.id}/conditions`).send({ condition: '' })).status,
    ).toBe(400);

    const resolved = await As(kit, 'doctor')
      .patch(`/patients/${patient.id}/conditions/${created.body.data.id}`)
      .send({ status: 'resolved' });
    expect(resolved.body.data.status).toBe('resolved');
    const list = await As(kit, 'pharmacist').get(`/patients/${patient.id}/conditions`);
    expect(list.body.data).toHaveLength(1);
    expect(kit.audits.map((entry) => entry.event.action)).toEqual(
      expect.arrayContaining(['condition.create', 'condition.update', 'condition.read']),
    );
  });

  it('404s for unknown condition or patient', async () => {
    expect(
      (
        await As(kit, 'doctor')
          .patch(`/patients/${patient.id}/conditions/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10`)
          .send({ status: 'resolved' })
      ).status,
    ).toBe(404);
    expect(
      (await As(kit, 'doctor').get('/patients/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10/conditions')).status,
    ).toBe(404);
  });
});

describe('US-PAT-007 privacy notice acknowledgment', () => {
  it('TC-PAT-024: records who, when and which version; audited', async () => {
    const response = await As(kit, 'receptionist')
      .post(`/patients/${patient.id}/consents`)
      .send({ consentType: 'privacy_notice', documentVersion: 'v-test-1', method: 'written' });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      consentType: 'privacy_notice',
      documentVersion: 'v-test-1',
      method: 'written',
      recordedBy: 'user-receptionist',
      acknowledgedAt: '2026-11-14T10:00:00.000Z',
      revokedAt: null,
    });
    expect(kit.audits.find((entry) => entry.event.action === 'consent.create')?.inTransaction).toBe(true);
    expect((await As(kit, 'doctor').get(`/patients/${patient.id}`)).body.data.privacyNoticeAcknowledged).toBe(
      true,
    );
  });

  it('TC-PAT-025: without an acknowledgment the flag is false; revoking removes it again', async () => {
    expect((await As(kit, 'doctor').get(`/patients/${patient.id}`)).body.data.privacyNoticeAcknowledged).toBe(
      false,
    );
    const created = await As(kit, 'receptionist')
      .post(`/patients/${patient.id}/consents`)
      .send({ consentType: 'privacy_notice', documentVersion: 'v1', method: 'in_person' });
    const revoked = await As(kit, 'receptionist')
      .post(`/patients/${patient.id}/consents/${created.body.data.id}/revoke`)
      .send({});
    expect(revoked.body.data.revokedAt).toBe('2026-11-14T10:00:00.000Z');
    expect((await As(kit, 'doctor').get(`/patients/${patient.id}`)).body.data.privacyNoticeAcknowledged).toBe(
      false,
    );
    expect(
      (
        await As(kit, 'receptionist')
          .post(`/patients/${patient.id}/consents/${created.body.data.id}/revoke`)
          .send({})
      ).status,
    ).toBe(409);
    const list = await As(kit, 'receptionist').get(`/patients/${patient.id}/consents`);
    expect(list.body.data).toHaveLength(1);
  });

  it('validates type, version and method; unknown patient/consent give 404', async () => {
    const bad = await As(kit, 'receptionist')
      .post(`/patients/${patient.id}/consents`)
      .send({ consentType: 'other', method: 'telepathy' });
    expect(Object.keys(bad.body.error.fieldErrors).sort()).toEqual([
      'consentType',
      'documentVersion',
      'method',
    ]);
    expect(
      (
        await As(kit, 'receptionist')
          .post('/patients/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10/consents')
          .send({ consentType: 'privacy_notice', documentVersion: 'v', method: 'written' })
      ).status,
    ).toBe(404);
    expect(
      (
        await As(kit, 'receptionist')
          .post(`/patients/${patient.id}/consents/6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10/revoke`)
          .send({})
      ).status,
    ).toBe(404);
  });

  it('serves the clinic-supplied notice from settings; neutral/unconfigured by default (CQ placeholder)', async () => {
    const empty = await As(kit, 'receptionist').get('/patients/privacy-notice');
    expect(empty.body.data).toEqual({ version: '', text: '', configured: false });
    kit.settings.set('patients.privacyNotice.version', 'clinic-v3');
    kit.settings.set('patients.privacyNotice.text', 'Clinic supplied text');
    const set = await As(kit, 'receptionist').get('/patients/privacy-notice');
    expect(set.body.data).toEqual({ version: 'clinic-v3', text: 'Clinic supplied text', configured: true });
  });
});
