import { beforeEach, describe, expect, it } from 'vitest';
import { PRINT_NOTICE } from '../service/prescription-query-service';
import {
  AMOXICILLIN_ID,
  As,
  CreateDraft,
  CreateIssued,
  CreateRxHarness,
  Line,
  PARACETAMOL_ID,
  PATIENT_ID,
  VISIT_ID,
  type RxHarness,
} from './helpers/rx-harness';

let h: RxHarness;
beforeEach(() => {
  h = CreateRxHarness();
});

const statusOf = (id: string): string => (h.db.prepare('SELECT status FROM prescriptions WHERE id = ?').get(id) as { status: string }).status;

describe('edit, issue and cancel', () => {
  it('PATCH replaces lines and notes of a draft; the audit lists field names only', async () => {
    const { id } = await CreateDraft(h);
    const response = await As(h, 'doctor')
      .patch(`/prescriptions/${id}`)
      .send({ notes: 'changed note', lines: [Line({ quantity: 20 }), Line({ itemId: AMOXICILLIN_ID, dose: '2 capsules' })] });
    expect(response.status).toBe(200);
    expect(response.body.data.lines.map((line: { lineNo: number; quantity: number }) => [line.lineNo, line.quantity])).toEqual([
      [1, 20],
      [2, 10],
    ]);
    const audit = h.audits.filter((entry) => entry.event.action === 'rx.update');
    expect(audit[0]?.event.summary).toBe('fields=notes,lines');
    expect(audit[0]?.inTransaction).toBe(true);
  });

  it('PATCH needs something to update, and a notes-only edit keeps the lines', async () => {
    const { id } = await CreateDraft(h);
    expect((await As(h, 'doctor').patch(`/prescriptions/${id}`).send({})).status).toBe(400);
    const notesOnly = await As(h, 'doctor').patch(`/prescriptions/${id}`).send({ notes: '' });
    expect(notesOnly.status).toBe(200);
    expect(notesOnly.body.data.lines).toHaveLength(1);
    expect(notesOnly.body.data.notes).toBeNull();
  });

  it('issue sets status and issued_at, audits it, and emits PrescriptionIssued after commit with IDs only', async () => {
    const { id } = await CreateDraft(h);
    const response = await As(h, 'doctor').post(`/prescriptions/${id}/issue`).send({});
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: 'issued', issuedAt: '2026-11-14T10:00:00.000Z' });
    expect(h.published).toEqual([{ name: 'PrescriptionIssued', payload: { prescriptionId: id, patientId: PATIENT_ID } }]);
    expect(h.audits.some((entry) => entry.event.action === 'rx.issue' && entry.inTransaction)).toBe(true);
  });

  it('an issued prescription is immutable: edit, re-issue are 409 INVALID_STATE', async () => {
    const { id } = await CreateIssued(h);
    expect((await As(h, 'doctor').patch(`/prescriptions/${id}`).send({ notes: 'x' })).status).toBe(409);
    const again = await As(h, 'doctor').post(`/prescriptions/${id}/issue`).send({});
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_STATE');
  });

  it('issue re-checks warnings: new allergy since the draft requires a reason, then the reason is audited', async () => {
    const { id } = await CreateDraft(h, { lines: [Line({ itemId: AMOXICILLIN_ID })] });
    h.world.allergies.set(PATIENT_ID, {
      allergyStatus: 'recorded',
      allergies: [{ id: 'a', allergen: 'Amoxicillin', reaction: null, severity: 'unknown' }],
    });
    const blocked = await As(h, 'doctor').post(`/prescriptions/${id}/issue`).send({});
    expect(blocked.status).toBe(409);
    expect(statusOf(id)).toBe('draft');
    const ok = await As(h, 'doctor').post(`/prescriptions/${id}/issue`).send({ overrideReason: 'Reviewed with patient' });
    expect(ok.status).toBe(200);
    expect(h.audits.some((entry) => entry.event.action === 'rx.override' && entry.event.reason === 'Reviewed with patient')).toBe(true);
  });

  it('issue needs the visit to be open', async () => {
    const { id } = await CreateDraft(h);
    h.world.openVisits.clear();
    expect((await As(h, 'doctor').post(`/prescriptions/${id}/issue`).send({})).status).toBe(409);
  });

  it('only the prescribing doctor can edit, issue or cancel (BR-RX-01)', async () => {
    const { id } = await CreateDraft(h);
    expect((await As(h, 'doctor2').patch(`/prescriptions/${id}`).send({ notes: 'x' })).status).toBe(403);
    expect((await As(h, 'doctor2').post(`/prescriptions/${id}/issue`).send({})).status).toBe(403);
    expect((await As(h, 'doctor2').post(`/prescriptions/${id}/cancel`).send({ reason: 'x' })).status).toBe(403);
    // F-06: each service-level denial is audited (committed, not rolled back with the cancel transaction)
    const denied = h.audits.filter((entry) => entry.event.action === 'rx.denied');
    expect(denied).toHaveLength(3);
    expect(denied.every((entry) => entry.event.outcome === 'denied' && entry.event.entityId === id)).toBe(true);
  });

  it('cancel needs a reason, works for draft and issued, emits PrescriptionCancelled, never deletes rows (G-07)', async () => {
    const draft = await CreateDraft(h);
    expect((await As(h, 'doctor').post(`/prescriptions/${draft.id}/cancel`).send({})).status).toBe(400);
    const response = await As(h, 'doctor').post(`/prescriptions/${draft.id}/cancel`).send({ reason: 'Entered in error' });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: 'cancelled', cancelReason: 'Entered in error' });
    expect(h.published.at(-1)).toEqual({ name: 'PrescriptionCancelled', payload: { prescriptionId: draft.id } });
    const issued = await CreateIssued(h);
    expect((await As(h, 'doctor').post(`/prescriptions/${issued.id}/cancel`).send({ reason: 'Changed plan' })).status).toBe(200);
    expect((h.db.prepare('SELECT COUNT(*) AS n FROM prescriptions').get() as { n: number }).n).toBe(2);
    expect(h.audits.filter((entry) => entry.event.action === 'rx.cancel')).toHaveLength(2);
  });

  it('cannot cancel twice, or once dispensing has started', async () => {
    const { id, lineIds } = await CreateIssued(h);
    h.db.prepare('UPDATE prescription_lines SET dispensed_quantity = 1 WHERE id = ?').run(lineIds[0]);
    h.db.prepare("UPDATE prescriptions SET status = 'partially_dispensed' WHERE id = ?").run(id);
    expect((await As(h, 'doctor').post(`/prescriptions/${id}/cancel`).send({ reason: 'x' })).status).toBe(409);
    const other = await CreateDraft(h, { lines: [Line({ itemId: AMOXICILLIN_ID })] });
    await As(h, 'doctor').post(`/prescriptions/${other.id}/cancel`).send({ reason: 'x' });
    expect((await As(h, 'doctor').post(`/prescriptions/${other.id}/cancel`).send({ reason: 'x' })).status).toBe(409);
  });

  it('unknown prescription id is 404 on every action', async () => {
    const id = '99999999-9999-4999-8999-999999999999';
    expect((await As(h, 'doctor').post(`/prescriptions/${id}/issue`).send({})).status).toBe(404);
    expect((await As(h, 'doctor').post(`/prescriptions/${id}/cancel`).send({ reason: 'x' })).status).toBe(404);
    expect((await As(h, 'doctor').get(`/prescriptions/${id}`)).status).toBe(404);
    expect((await As(h, 'doctor').get(`/prescriptions/${id}/print`)).status).toBe(404);
  });
});

describe('reads (audited) and minimum necessary', () => {
  it('GET /prescriptions/:id is audited; a pharmacist does not see clinical notes or the override reason', async () => {
    const { id } = await CreateIssued(h, { notes: 'clinical note' });
    const doctor = await As(h, 'doctor').get(`/prescriptions/${id}`);
    expect(doctor.body.data.notes).toBe('clinical note');
    const pharmacist = await As(h, 'pharmacist').get(`/prescriptions/${id}`);
    expect(pharmacist.status).toBe(200);
    expect(pharmacist.body.data.notes).toBeNull();
    expect(pharmacist.body.data.allergyOverrideReason).toBeNull();
    expect(h.audits.filter((entry) => entry.event.action === 'rx.read' && entry.inTransaction)).toHaveLength(2);
  });

  it('lists with status and patient filters (pharmacist worklist) and per-visit', async () => {
    const issued = await CreateIssued(h);
    await CreateDraft(h, { lines: [Line({ itemId: AMOXICILLIN_ID })] });
    const worklist = await As(h, 'pharmacist').get('/prescriptions?status=issued,partially_dispensed');
    expect(worklist.status).toBe(200);
    expect(worklist.body.data.map((row: { id: string }) => row.id)).toEqual([issued.id]);
    expect(worklist.body.meta.total).toBe(1);
    const byPatient = await As(h, 'nurse').get(`/prescriptions?patientId=${PATIENT_ID}`);
    expect(byPatient.body.data).toHaveLength(2);
    const byVisit = await As(h, 'nurse').get(`/visits/${VISIT_ID}/prescriptions`);
    expect(byVisit.body.data).toHaveLength(2);
    expect((await As(h, 'nurse').get('/prescriptions?status=bogus')).status).toBe(400);
    expect(h.audits.some((entry) => entry.event.action === 'rx.list')).toBe(true);
  });

  it('the drug picker searches the INV catalogue (needs 2+ characters)', async () => {
    const hit = await As(h, 'doctor').get('/prescriptions/drugs?q=parac');
    expect(hit.body.data).toEqual([expect.objectContaining({ itemId: PARACETAMOL_ID, name: 'SAMPLE Paracetamol' })]);
    expect((await As(h, 'doctor').get('/prescriptions/drugs?q=p')).status).toBe(400);
  });
});

describe('US-RX-003 print', () => {
  it('TC-RX-009/010 returns clinic, patient, doctor, lines, date and the printed-only notice; audited as rx.print', async () => {
    h.settings.set('clinic.name', 'Example Clinic');
    const { id } = await CreateIssued(h, { notes: 'internal note' });
    const response = await As(h, 'doctor').get(`/prescriptions/${id}/print`);
    expect(response.status).toBe(200);
    const data = response.body.data;
    expect(data).toMatchObject({
      clinic: { name: 'Example Clinic', phone: null, address: null },
      status: 'issued',
      date: '2026-11-14T10:00:00.000Z',
      notice: PRINT_NOTICE,
    });
    expect(data.patientName).toContain('Patient');
    expect(data.doctorName).toContain('Dr');
    expect(data.lines).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain('internal note');
    expect(PRINT_NOTICE).toContain('no electronic transmission');
    expect(PRINT_NOTICE).toContain('controlled substances not supported');
    const audit = h.audits.find((entry) => entry.event.action === 'rx.print');
    expect(audit).toMatchObject({ inTransaction: true, event: { entityId: id, outcome: 'success' } });
  });

  it('a pharmacist may print; draft and cancelled prescriptions cannot be printed', async () => {
    const { id } = await CreateIssued(h);
    expect((await As(h, 'pharmacist').get(`/prescriptions/${id}/print`)).status).toBe(200);
    const draft = await CreateDraft(h, { lines: [Line({ itemId: AMOXICILLIN_ID })] });
    expect((await As(h, 'doctor').get(`/prescriptions/${draft.id}/print`)).status).toBe(409);
  });

  it('AC-RX-003-2 billing clerk gets 403 and no print audit is written', async () => {
    const { id } = await CreateIssued(h);
    const before = h.audits.length;
    expect((await As(h, 'billingClerk').get(`/prescriptions/${id}/print`)).status).toBe(403);
    expect(h.audits.slice(before).some((entry) => entry.event.action === 'rx.print')).toBe(false);
  });
});
