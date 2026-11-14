import { beforeEach, describe, expect, it } from 'vitest';
import { Call, DataOf, StartWalkIn } from './api-helpers';
import { ActionsOf, Count, CreateHarness, DOCTOR_STAFF, PATIENT_ID, type Harness } from './test-harness';

let harness: Harness;

beforeEach(() => {
  harness = CreateHarness();
});

interface VisitData {
  id: string;
  status: string;
  patientId: string;
  doctorId: string;
  appointmentId: string | null;
  chiefComplaint: string | null;
  endedAt: string | null;
}

describe('US-VIS-001 start a visit', () => {
  it('starts from a checked-in appointment as a nurse, takes patient and doctor from it and emits VisitStarted (TC-VIS-001)', async () => {
    const response = await Call(harness, 'post', '/visits', 'nurse', { appointmentId: 'appt-1' });
    expect(response.status).toBe(201);
    expect(DataOf<VisitData>(response)).toMatchObject({ status: 'open', patientId: PATIENT_ID, doctorId: DOCTOR_STAFF, appointmentId: 'appt-1' });
    expect(harness.events).toEqual([{ name: 'VisitStarted', payload: { visitId: DataOf<VisitData>(response).id, appointmentId: 'appt-1', patientId: PATIENT_ID } }]);
    expect(ActionsOf(harness)).toEqual(['visit.started']);
  });

  it('rejects an appointment that is not checked in (TC-VIS-004)', async () => {
    const response = await Call(harness, 'post', '/visits', 'nurse', { appointmentId: 'appt-2' });
    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('INVALID_STATE');
    expect(Count(harness, 'visits')).toBe(0);
    expect(harness.events).toHaveLength(0);
  });

  it('rejects an unknown appointment and a second visit for the same appointment', async () => {
    expect((await Call(harness, 'post', '/visits', 'nurse', { appointmentId: 'nope' })).status).toBe(404);
    const first = await Call(harness, 'post', '/visits', 'nurse', { appointmentId: 'appt-1' });
    const again = await Call(harness, 'post', '/visits', 'doctor', { appointmentId: 'appt-1' });
    expect(again.status).toBe(409);
    expect(again.body.error?.code).toBe('CONFLICT');
    expect(Count(harness, 'visits')).toBe(1);
    expect(DataOf<VisitData>(first).id).toBeDefined();
  });

  it('starts a walk-in visit for a patient and a doctor (BR-VIS-01)', async () => {
    const response = await Call(harness, 'post', '/visits', 'doctor', { patientId: PATIENT_ID, doctorId: DOCTOR_STAFF });
    expect(response.status).toBe(201);
    expect(DataOf<VisitData>(response).appointmentId).toBeNull();
  });

  it('walk-in validation: unknown patient 404, inactive patient 409, non-doctor staff 400, duplicate open visit 409', async () => {
    const start = (body: object) => Call(harness, 'post', '/visits', 'doctor', body);
    expect((await start({ patientId: 'ghost', doctorId: DOCTOR_STAFF })).status).toBe(404);
    harness.patients.inactive.add(PATIENT_ID);
    expect((await start({ patientId: PATIENT_ID, doctorId: DOCTOR_STAFF })).status).toBe(409);
    harness.patients.inactive.clear();
    expect((await start({ patientId: PATIENT_ID, doctorId: 'staff-unknown' })).body.error?.fieldErrors?.doctorId).toBeDefined();
    expect((await start({ patientId: PATIENT_ID, doctorId: DOCTOR_STAFF })).status).toBe(201);
    expect((await start({ patientId: PATIENT_ID, doctorId: DOCTOR_STAFF })).status).toBe(409);
  });

  it('body validation: needs an appointment or patient+doctor, not both, no unknown fields', async () => {
    const start = (body: object) => Call(harness, 'post', '/visits', 'doctor', body);
    expect((await start({})).status).toBe(400);
    expect((await start({ patientId: PATIENT_ID })).body.error?.fieldErrors?.doctorId).toBeDefined();
    expect((await start({ appointmentId: 'appt-1', patientId: PATIENT_ID })).status).toBe(400);
    expect((await start({ appointmentId: 'appt-1', extra: 1 })).status).toBe(400);
  });

  it('a failing audit rolls the visit back (audit in the same transaction)', async () => {
    let fail = false;
    const failing = CreateHarness({ auditFails: () => fail });
    fail = true;
    const response = await Call(failing, 'post', '/visits', 'doctor', { patientId: PATIENT_ID, doctorId: DOCTOR_STAFF });
    expect(response.status).toBe(500);
    expect(Count(failing, 'visits')).toBe(0);
    expect(failing.events).toHaveLength(0);
  });

  it('an unavailable APT interface answers 503 for an appointment start (no partial data); walk-ins keep working', async () => {
    harness.appointments.set('down', { id: 'down', patientId: PATIENT_ID, doctorId: DOCTOR_STAFF, status: 'checked_in' });
    harness.appointmentsDown.value = true;
    expect((await Call(harness, 'post', '/visits', 'nurse', { appointmentId: 'appt-1' })).status).toBe(503);
    expect(Count(harness, 'visits')).toBe(0);
    expect((await Call(harness, 'post', '/visits', 'doctor', { patientId: PATIENT_ID, doctorId: DOCTOR_STAFF })).status).toBe(201);
  });
});

describe('visit content and completion', () => {
  it('doctor updates chief complaint, history, examination, plan and follow-up date; text is encrypted at rest (G-02)', async () => {
    const id = await StartWalkIn(harness);
    const response = await Call(harness, 'patch', `/visits/${id}`, 'doctor', {
      chiefComplaint: 'Persistent cough for 5 days',
      history: 'No prior episodes',
      examination: 'Chest clear',
      plan: 'Rest, fluids',
      followUpDate: '2026-11-21',
    });
    expect(response.status).toBe(200);
    expect(DataOf<VisitData>(response).chiefComplaint).toBe('Persistent cough for 5 days');
    const raw = harness.db.prepare('SELECT chief_complaint_enc AS c, history_enc AS h FROM visits WHERE id = ?').get(id) as { c: string; h: string };
    expect(raw.c).not.toContain('cough');
    expect(raw.c.startsWith('v1.')).toBe(true);
    expect(harness.cipher.Decrypt(raw.c, `visits.chief_complaint_enc.${id}`)).toBe('Persistent cough for 5 days');
    expect(() => harness.cipher.Decrypt(raw.c, 'visits.chief_complaint_enc.other-id')).toThrow();
    expect(ActionsOf(harness)).toContain('visit.updated');
  });

  it('audit summaries carry field names, never clinical text (G-06)', async () => {
    const id = await StartWalkIn(harness);
    await Call(harness, 'patch', `/visits/${id}`, 'doctor', { chiefComplaint: 'SECRET-COMPLAINT-TEXT' });
    expect(JSON.stringify(harness.audit)).not.toContain('SECRET-COMPLAINT-TEXT');
  });

  it('validates update input: empty body, bad date, text over 10000 characters (boundary) and a nurse is denied', async () => {
    const id = await StartWalkIn(harness);
    const patch = (body: object, role = 'doctor') => Call(harness, 'patch', `/visits/${id}`, role, body);
    expect((await patch({})).status).toBe(400);
    expect((await patch({ followUpDate: '2026-02-31' })).status).toBe(400);
    expect((await patch({ followUpDate: null })).status).toBe(200);
    expect((await patch({ plan: 'x'.repeat(10_000) })).status).toBe(200);
    expect((await patch({ plan: 'x'.repeat(10_001) })).status).toBe(400);
    expect((await patch({ plan: 'a' }, 'nurse')).status).toBe(403);
  });

  it('completing requires a diagnosis by default (422), then emits VisitCompleted once and locks the visit', async () => {
    const id = await StartWalkIn(harness);
    const blocked = await Call(harness, 'post', `/visits/${id}/complete`, 'doctor');
    expect(blocked.status).toBe(422);
    expect(harness.events.filter((event) => event.name === 'VisitCompleted')).toHaveLength(0);
    await Call(harness, 'post', `/visits/${id}/diagnoses`, 'doctor', { icd10Code: 'I10', isPrimary: true });
    const done = await Call(harness, 'post', `/visits/${id}/complete`, 'doctor');
    expect(done.status).toBe(200);
    expect(DataOf<VisitData>(done)).toMatchObject({ status: 'completed' });
    expect(DataOf<VisitData>(done).endedAt).toBe('2026-11-14T09:00:00.000Z');
    expect(harness.events.filter((event) => event.name === 'VisitCompleted')).toEqual([
      { name: 'VisitCompleted', payload: { visitId: id, patientId: PATIENT_ID, appointmentId: null } },
    ]);
    expect((await Call(harness, 'post', `/visits/${id}/complete`, 'doctor')).status).toBe(409);
    expect((await Call(harness, 'patch', `/visits/${id}`, 'doctor', { plan: 'late' })).status).toBe(409);
    expect((await Call(harness, 'post', `/visits/${id}/diagnoses`, 'doctor', { icd10Code: 'J00' })).status).toBe(409);
  });

  it('the diagnosis requirement can be switched off by setting', async () => {
    harness.settings.set('visits.requireDiagnosisToComplete', false);
    const id = await StartWalkIn(harness);
    expect((await Call(harness, 'post', `/visits/${id}/complete`, 'doctor')).status).toBe(200);
  });

  it('unknown visit ids answer 404', async () => {
    expect((await Call(harness, 'get', '/visits/nope', 'doctor')).status).toBe(404);
    expect((await Call(harness, 'post', '/visits/nope/complete', 'doctor')).status).toBe(404);
    expect((await Call(harness, 'patch', '/visits/nope', 'doctor', { plan: 'x' })).status).toBe(404);
  });
});

describe('visit detail, list and history (US-VIS-006)', () => {
  it('detail returns the patient banner with allergies and audits visit, vitals and note reads (G-14)', async () => {
    const id = await StartWalkIn(harness);
    harness.audit.length = 0;
    const response = await Call(harness, 'get', `/visits/${id}`, 'nurse');
    expect(response.status).toBe(200);
    expect(DataOf<{ patient: { displayName: string; allergies: { allergies: unknown[] } } }>(response).patient).toMatchObject({ displayName: 'Sample, Pat' });
    expect(DataOf<{ patient: { allergies: { allergies: unknown[] } } }>(response).patient.allergies.allergies).toHaveLength(1);
    expect(ActionsOf(harness)).toEqual(['visit.read', 'vitals.read', 'note.read']);
  });

  it('the banner degrades when PAT is unavailable instead of failing the visit (G-26)', async () => {
    const id = await StartWalkIn(harness);
    harness.patients.failBanner.value = true;
    const response = await Call(harness, 'get', `/visits/${id}`, 'doctor');
    expect(response.status).toBe(200);
    expect(DataOf<{ patient: object }>(response).patient).toEqual({ displayName: null, allergies: null, unavailable: true });
  });

  it('lists open visits with filters and pagination, audited', async () => {
    const first = await StartWalkIn(harness);
    await Call(harness, 'post', '/visits', 'doctor', { patientId: 'patient-2', doctorId: DOCTOR_STAFF });
    await Call(harness, 'patch', `/visits/${first}`, 'doctor', { plan: 'x' });
    const all = await Call(harness, 'get', '/visits?status=open&pageSize=1&page=2', 'nurse');
    expect(all.status).toBe(200);
    expect(DataOf<unknown[]>(all)).toHaveLength(1);
    expect(all.body).toMatchObject({ success: true });
    expect(ActionsOf(harness)).toContain('visit.list');
    expect((await Call(harness, 'get', '/visits?bogus=1', 'nurse')).status).toBe(400);
    expect(DataOf<unknown[]>(await Call(harness, 'get', '/visits?patientId=patient-2', 'nurse'))).toHaveLength(1);
  });

  it('patient history lists visits newest first and is audited against the patient (TC-VIS-017)', async () => {
    const first = await StartWalkIn(harness);
    await Call(harness, 'post', `/visits/${first}/diagnoses`, 'doctor', { icd10Code: 'I10', isPrimary: true });
    await Call(harness, 'post', `/visits/${first}/complete`, 'doctor');
    harness.db.prepare("UPDATE visits SET started_at = '2026-11-01T09:00:00.000Z' WHERE id = ?").run(first);
    const second = await StartWalkIn(harness);
    harness.audit.length = 0;
    const response = await Call(harness, 'get', `/patients/${PATIENT_ID}/visits`, 'doctor');
    const items = DataOf<Array<{ id: string; primaryDiagnosisCode: string | null; diagnosisCount: number }>>(response);
    expect(items.map((item) => item.id)).toEqual([second, first]);
    expect(items[1]).toMatchObject({ primaryDiagnosisCode: 'I10', diagnosisCount: 1 });
    expect(harness.audit).toEqual([expect.objectContaining({ action: 'visit.history.read', entityType: 'patient', entityId: PATIENT_ID })]);
    expect((await Call(harness, 'get', '/patients/ghost/visits', 'doctor')).status).toBe(404);
  });
});

describe('public interface helpers', () => {
  it('billing summary carries IDs, times and counts only; IsOpen follows the status', async () => {
    const id = await StartWalkIn(harness);
    const { visits } = harness.services;
    expect(visits.IsOpen(id)).toBe(true);
    expect(visits.GetBillingSummary(id)).toEqual({
      visitId: id,
      patientId: PATIENT_ID,
      doctorId: DOCTOR_STAFF,
      appointmentId: null,
      status: 'open',
      startedAt: '2026-11-14T09:00:00.000Z',
      endedAt: null,
      diagnosisCount: 0,
    });
    expect(visits.GetBillingSummary('nope')).toBeNull();
    expect(visits.IsOpen('nope')).toBe(false);
    expect(visits.IsKnown(id)).toBe(true);
  });
});
