import { beforeEach, describe, expect, it } from 'vitest';
import {
  AMOXICILLIN_ID,
  ActionsOf,
  As,
  CONTROLLED_ID,
  CreateDraft,
  CreateRxHarness,
  INACTIVE_ID,
  Line,
  PARACETAMOL_ID,
  PATIENT_ID,
  UserIdFor,
  VISIT_ID,
  type RxHarness,
} from './helpers/rx-harness';

let h: RxHarness;
beforeEach(() => {
  h = CreateRxHarness();
});

const create = (body: Record<string, unknown>, role = 'doctor') => As(h, role).post('/prescriptions').send(body);

describe('US-RX-001 create prescription', () => {
  it('TC-RX-001 saves a draft linked to the open visit with catalogue drug, audited in the same transaction', async () => {
    const response = await create({ visitId: VISIT_ID, lines: [Line({ instructions: 'Take with water' })], notes: 'visit note' });
    expect(response.status).toBe(201);
    const data = response.body.data;
    expect(data).toMatchObject({ visitId: VISIT_ID, patientId: PATIENT_ID, status: 'draft', notes: 'visit note' });
    expect(data.lines[0]).toMatchObject({
      lineNo: 1,
      itemId: PARACETAMOL_ID,
      drugName: 'SAMPLE Paracetamol',
      dispensedQuantity: 0,
      instructions: 'Take with water',
    });
    const audit = h.audits.find((entry) => entry.event.action === 'rx.create');
    expect(audit).toMatchObject({ inTransaction: true, event: { outcome: 'success', entityId: data.id } });
    expect(JSON.stringify(audit?.event)).not.toContain('visit note');
    expect(JSON.stringify(audit?.event)).not.toContain('Take with water');
  });

  it('stores notes and instructions encrypted (raw DB value is not plaintext)', async () => {
    const { id } = await CreateDraft(h, { notes: 'secret clinical note', lines: [Line({ instructions: 'secret instruction' })] });
    const rx = h.db.prepare('SELECT notes_enc AS n FROM prescriptions WHERE id = ?').get(id) as { n: string };
    const line = h.db.prepare('SELECT instructions_enc AS i FROM prescription_lines WHERE prescription_id = ?').get(id) as { i: string };
    expect(rx.n).not.toContain('secret clinical note');
    expect(line.i).not.toContain('secret instruction');
    expect(h.cipher.Decrypt(rx.n, `prescriptions.notes_enc.${id}`)).toBe('secret clinical note');
  });

  it.each([
    ['dose', { dose: '' }],
    ['frequency', { frequency: '' }],
    ['drugName', { drugName: '' }],
  ])('TC-RX-002 rejects a line missing %s with a field error (400)', async (field, override) => {
    const response = await create({ visitId: VISIT_ID, lines: [Line(override)] });
    expect(response.status).toBe(400);
    expect(response.body.error.fieldErrors[`lines.0.${field}`]).toBeDefined();
  });

  it('rejects unknown properties, empty line list and bad ids (strict schemas)', async () => {
    expect((await create({ visitId: VISIT_ID, lines: [Line({ extra: 1 })] })).status).toBe(400);
    expect((await create({ visitId: VISIT_ID, lines: [] })).status).toBe(400);
    expect((await create({ visitId: 'nope', lines: [Line()] })).status).toBe(400);
    expect((await create({ visitId: VISIT_ID, lines: [Line()], surprise: true })).status).toBe(400);
  });

  it('TC-RX-003 duration 0 rejected, 1 accepted; no maximum while CQ-020 is open (neutral default)', async () => {
    expect((await create({ visitId: VISIT_ID, lines: [Line({ durationDays: 0 })] })).status).toBe(400);
    expect((await create({ visitId: VISIT_ID, lines: [Line({ durationDays: 1 })] })).status).toBe(201);
    expect((await create({ visitId: VISIT_ID, lines: [Line({ durationDays: 366 })] })).status).toBe(201);
    expect((await create({ visitId: VISIT_ID, lines: [Line({ durationDays: 1.5 })] })).status).toBe(400);
  });

  it('TC-RX-003 a configured maximum rejects max+1 and accepts max (boundary)', async () => {
    h.settings.set('rx.maxDurationDays', 365);
    expect((await create({ visitId: VISIT_ID, lines: [Line({ durationDays: 365 })] })).status).toBe(201);
    const over = await create({ visitId: VISIT_ID, lines: [Line({ durationDays: 366 })] });
    expect(over.status).toBe(400);
    expect(over.body.error.fieldErrors['lines.0.durationDays'][0]).toContain('365');
  });

  it('rejects quantity 0 and non-integer quantity', async () => {
    expect((await create({ visitId: VISIT_ID, lines: [Line({ quantity: 0 })] })).status).toBe(400);
    expect((await create({ visitId: VISIT_ID, lines: [Line({ quantity: 2.5 })] })).status).toBe(400);
  });

  it('AC-RX-001-3 blocks controlled substances with a clear message (BR-RX-03, TC-RX-016)', async () => {
    const response = await create({ visitId: VISIT_ID, lines: [Line({ itemId: CONTROLLED_ID })] });
    expect(response.status).toBe(422);
    expect(response.body.error.message).toContain('Controlled-substance prescribing is not supported');
  });

  it('rejects unknown and inactive catalogue items; a free-text drug (no itemId) is accepted', async () => {
    const unknown = await create({ visitId: VISIT_ID, lines: [Line({ itemId: '99999999-9999-4999-8999-999999999999' })] });
    expect(unknown.status).toBe(400);
    expect((await create({ visitId: VISIT_ID, lines: [Line({ itemId: INACTIVE_ID })] })).status).toBe(400);
    const free = await create({ visitId: VISIT_ID, lines: [Line({ itemId: undefined, drugName: 'Free text drug' })] });
    expect(free.status).toBe(201);
    expect(free.body.data.lines[0].itemId).toBeNull();
  });

  it('requires an existing, open visit (404 / 409)', async () => {
    expect((await create({ visitId: '99999999-9999-4999-8999-999999999999', lines: [Line()] })).status).toBe(404);
    h.world.openVisits.delete(VISIT_ID);
    const closed = await create({ visitId: VISIT_ID, lines: [Line()] });
    expect(closed.status).toBe(409);
    expect(closed.body.error.code).toBe('VISIT_CLOSED');
  });

  it('TC-RX-004 only a doctor with a staff profile can prescribe (403 for rx.write holders without one)', async () => {
    h.world.doctors.delete(UserIdFor('doctor'));
    expect((await create({ visitId: VISIT_ID, lines: [Line()] })).status).toBe(403);
  });

  it('fails closed with 503 when a dependency (visit service) is down, without leaking details', async () => {
    h.world.failing.add('visit');
    const response = await create({ visitId: VISIT_ID, lines: [Line()] });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('DEPENDENCY_UNAVAILABLE');
    expect(JSON.stringify(response.body)).not.toContain('down');
  });
});

describe('US-RX-002 advisory allergy and duplicate-therapy warnings (G-09)', () => {
  const allergic = () =>
    h.world.allergies.set(PATIENT_ID, {
      allergyStatus: 'recorded',
      allergies: [{ id: 'a1', allergen: 'Amoxicillin', reaction: 'Rash', severity: 'moderate' }],
    });

  it('TC-RX-005 allergen text matching the drug name returns 409 ALLERGY_WARNING listing the conflict; nothing is saved', async () => {
    allergic();
    const response = await create({ visitId: VISIT_ID, lines: [Line({ itemId: AMOXICILLIN_ID })] });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ALLERGY_WARNING');
    expect(response.body.error.warnings).toEqual([
      expect.objectContaining({ type: 'allergy', lineIndex: 0, matchedAllergen: 'Amoxicillin', reaction: 'Rash' }),
    ]);
    expect((h.db.prepare('SELECT COUNT(*) AS n FROM prescriptions').get() as { n: number }).n).toBe(0);
    const denied = h.audits.find((entry) => entry.event.outcome === 'denied');
    expect(denied?.event.summary).toContain('advisory_warning');
    expect(JSON.stringify(denied?.event)).not.toContain('Amoxicillin');
  });

  it('TC-RX-006 an override reason lets the doctor continue; reason is stored encrypted and audited', async () => {
    allergic();
    const reason = 'Benefit outweighs risk; patient tolerated this drug previously';
    const response = await create({ visitId: VISIT_ID, lines: [Line({ itemId: AMOXICILLIN_ID })], overrideReason: reason });
    expect(response.status).toBe(201);
    expect(response.body.data.allergyOverrideReason).toBe(reason);
    const raw = h.db.prepare('SELECT allergy_override_reason_enc AS r FROM prescriptions').get() as { r: string };
    expect(raw.r).not.toContain('Benefit');
    const override = h.audits.find((entry) => entry.event.action === 'rx.override');
    expect(override).toMatchObject({ inTransaction: true, event: { reason, outcome: 'success' } });
    expect(override?.event.summary).not.toContain('Amoxicillin');
  });

  it('the check endpoint is advisory: returns warnings with 200 and never blocks', async () => {
    allergic();
    const response = await As(h, 'doctor')
      .post('/prescriptions/check')
      .send({ patientId: PATIENT_ID, lines: [Line({ itemId: AMOXICILLIN_ID }), Line()] });
    expect(response.status).toBe(200);
    expect(response.body.data.warnings).toHaveLength(1);
    expect(response.body.data.allergyStatus).toBe('recorded');
    expect(ActionsOf(h)).toContain('rx.check');
  });

  it('the check endpoint accepts a visitId instead of a patientId, but not both or neither', async () => {
    allergic();
    const byVisit = await As(h, 'doctor')
      .post('/prescriptions/check')
      .send({ visitId: VISIT_ID, lines: [Line({ itemId: AMOXICILLIN_ID })] });
    expect(byVisit.body.data.warnings).toHaveLength(1);
    const both = await As(h, 'doctor').post('/prescriptions/check').send({ visitId: VISIT_ID, patientId: PATIENT_ID, lines: [Line()] });
    expect(both.status).toBe(400);
    expect((await As(h, 'doctor').post('/prescriptions/check').send({ lines: [Line()] })).status).toBe(400);
    const unknown = await As(h, 'doctor')
      .post('/prescriptions/check')
      .send({ visitId: '99999999-9999-4999-8999-999999999999', lines: [Line()] });
    expect(unknown.status).toBe(404);
  });

  it('TC-RX-007 the same drug twice in one prescription gives a duplicate-therapy warning', async () => {
    const response = await create({ visitId: VISIT_ID, lines: [Line(), Line()] });
    expect(response.status).toBe(409);
    expect(response.body.error.warnings[0]).toMatchObject({ type: 'duplicate_therapy', lineIndex: 1, existingPrescriptionId: null });
  });

  it('TC-RX-007 the same drug already on an active issued prescription gives a duplicate warning; after the course ends it does not', async () => {
    const first = await CreateDraft(h);
    await As(h, 'doctor').post(`/prescriptions/${first.id}/issue`).send({});
    const again = await create({ visitId: VISIT_ID, lines: [Line()] });
    expect(again.status).toBe(409);
    expect(again.body.error.warnings[0]).toMatchObject({ type: 'duplicate_therapy', existingPrescriptionId: first.id });
    h.clock.Advance(5 * 86_400_000 + 1000);
    expect((await create({ visitId: VISIT_ID, lines: [Line()] })).status).toBe(201);
  });

  it('TC-RX-008 no warning when nothing matches (different drug, unknown allergy status)', async () => {
    h.world.allergies.set(PATIENT_ID, { allergyStatus: 'unknown', allergies: [] });
    const response = await As(h, 'doctor').post('/prescriptions/check').send({ patientId: PATIENT_ID, lines: [Line()] });
    expect(response.body.data).toEqual({ warnings: [], allergyStatus: 'unknown' });
  });

  it('no drug-class inference: a penicillin allergy does not flag amoxicillin (G-12)', async () => {
    h.world.allergies.set(PATIENT_ID, {
      allergyStatus: 'recorded',
      allergies: [{ id: 'a1', allergen: 'Penicillin', reaction: null, severity: 'unknown' }],
    });
    expect((await create({ visitId: VISIT_ID, lines: [Line({ itemId: AMOXICILLIN_ID })] })).status).toBe(201);
  });

  it('check for an unknown patient is 404; allergy service down is 503 (never silently skipped)', async () => {
    const missing = await As(h, 'doctor')
      .post('/prescriptions/check')
      .send({ patientId: '99999999-9999-4999-8999-999999999999', lines: [Line()] });
    expect(missing.status).toBe(404);
    h.world.failing.add('patient');
    expect((await create({ visitId: VISIT_ID, lines: [Line()] })).status).toBe(503);
  });
});
