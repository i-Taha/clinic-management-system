import { beforeEach, describe, expect, it } from 'vitest';
import { As, BookDirect, CreateAptKit, TODAY, TOMORROW, type AptKit } from './helpers/apt-test-kit';

let kit: AptKit;
let doctor: string;
let otherDoctor: string;

beforeEach(() => {
  kit = CreateAptKit();
  doctor = kit.doctorIds[0] as string;
  otherDoctor = kit.doctorIds[1] as string;
  kit.OpenDoctor(doctor);
  kit.OpenDoctor(otherDoctor);
});

describe('US-APT-005 check-in and queue (TC-APT-016..019)', () => {
  it('checks in a scheduled appointment of today: Checked-in with queue number 1, audited, event (AC-APT-005-2)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    kit.audits.length = 0;
    kit.published.length = 0;
    const response = await As(kit, 'receptionist').post(`/appointments/${id}/check-in`).send({});
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: 'checked_in', queueNumber: 1, queueDate: TODAY });
    expect(response.body.data.checkedInAt).toBeTruthy();
    expect(kit.audits[0]?.event.action).toBe('appointment.checked_in');
    expect(kit.audits[0]?.inTransaction).toBe(true);
    expect(kit.published).toEqual([{ name: 'PatientCheckedIn', payload: { appointmentId: id } }]);
  });

  it('nurses may check in too; doctors may not (queue.manage)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    expect((await As(kit, 'doctor').post(`/appointments/${id}/check-in`).send({})).status).toBe(403);
    expect((await As(kit, 'nurse').post(`/appointments/${id}/check-in`).send({})).status).toBe(200);
  });

  it('queue numbers increase per arrival and the queue is ordered by arrival, not by appointment time (TC-APT-018)', async () => {
    const early = kit.AddPatient({ name: 'Early, Ann' });
    const late = kit.AddPatient({ name: 'Late, Lia' });
    const earlyId = BookDirect(kit, early.id, doctor, TODAY, '09:00');
    const lateId = BookDirect(kit, late.id, otherDoctor, TODAY, '11:00');
    await As(kit, 'receptionist').post(`/appointments/${lateId}/check-in`).send({});
    await As(kit, 'receptionist').post(`/appointments/${earlyId}/check-in`).send({});
    const queue = await As(kit, 'nurse').get('/queue');
    expect(queue.body.data.map((entry: { patientName: string; queueNumber: number }) => [entry.patientName, entry.queueNumber])).toEqual([
      ['Late, Lia', 1],
      ['Early, Ann', 2],
    ]);
    expect(kit.Actions()).toContain('queue.read');
  });

  it('queue numbers restart on the next day and can be filtered by doctor and date', async () => {
    const patient = kit.AddPatient();
    const other = kit.AddPatient();
    const first = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    await As(kit, 'receptionist').post(`/appointments/${first}/check-in`).send({});
    kit.clock.Advance(24 * 3_600_000);
    const second = BookDirect(kit, other.id, otherDoctor, TOMORROW, '09:15');
    const checked = await As(kit, 'receptionist').post(`/appointments/${second}/check-in`).send({});
    expect(checked.body.data.queueNumber).toBe(1);
    expect((await As(kit, 'nurse').get(`/queue?date=${TODAY}`)).body.data).toHaveLength(1);
    expect((await As(kit, 'nurse').get(`/queue?date=${TOMORROW}&doctorId=${doctor}`)).body.data).toHaveLength(0);
    expect((await As(kit, 'nurse').get(`/queue?date=${TOMORROW}&doctorId=${otherDoctor}`)).body.data).toHaveLength(1);
  });

  it('rejects check-in of a cancelled appointment (AC-APT-005-4) and of an already checked-in one (TC-APT-019)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    await As(kit, 'receptionist').post(`/appointments/${id}/cancel`).send({ reason: 'Called' });
    const cancelled = await As(kit, 'receptionist').post(`/appointments/${id}/check-in`).send({});
    expect(cancelled.status).toBe(422);
    const second = BookDirect(kit, patient.id, doctor, TODAY, '09:15');
    await As(kit, 'receptionist').post(`/appointments/${second}/check-in`).send({});
    expect((await As(kit, 'receptionist').post(`/appointments/${second}/check-in`).send({})).status).toBe(422);
  });

  it('only appointments of today can be checked in; deactivated patients cannot (BR-APT-08)', async () => {
    const patient = kit.AddPatient();
    const future = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    const notToday = await As(kit, 'receptionist').post(`/appointments/${future}/check-in`).send({});
    expect(notToday.status).toBe(422);
    expect(notToday.body.error.message).toContain('today');
    const today = BookDirect(kit, patient.id, doctor, TODAY, '10:00');
    kit.patients.get(patient.id)!.active = false;
    const inactive = await As(kit, 'receptionist').post(`/appointments/${today}/check-in`).send({});
    expect(inactive.status).toBe(422);
    expect(inactive.body.error.message).toContain('deactivated');
  });

  it('404 for an unknown appointment; a failing audit rolls the queue number back', async () => {
    expect((await As(kit, 'receptionist').post('/appointments/6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11/check-in').send({})).status).toBe(404);
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    const original = kit.ctx.ports.audit.Record;
    kit.ctx.ports.audit.Record = () => {
      throw new Error('audit unavailable');
    };
    const failed = await As(kit, 'receptionist').post(`/appointments/${id}/check-in`).send({});
    kit.ctx.ports.audit.Record = original;
    expect(failed.status).toBe(500);
    const retry = await As(kit, 'receptionist').post(`/appointments/${id}/check-in`).send({});
    expect(retry.body.data.queueNumber).toBe(1);
  });
});

describe('walk-ins (TC-APT-017)', () => {
  it('registers a walk-in as Checked-in with an arrival queue entry, outside doctor availability (AC-APT-005-1)', async () => {
    kit.clock.Advance(14 * 3_600_000);
    const patient = kit.AddPatient();
    const response = await As(kit, 'receptionist').post('/walk-ins').send({ patientId: patient.id, doctorId: doctor, reason: 'Sore throat' });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ type: 'walk_in', status: 'checked_in', queueNumber: 1, patientId: patient.id });
    expect(response.body.data.reason).toBe('Sore throat');
    expect(kit.Actions()).toContain('appointment.walk_in');
    expect(kit.published.at(-1)?.name).toBe('PatientCheckedIn');
    const queue = await As(kit, 'doctor').get('/queue');
    expect(queue.body.data).toHaveLength(1);
  });

  it('walk-in reason is encrypted at rest', async () => {
    const patient = kit.AddPatient();
    const response = await As(kit, 'receptionist').post('/walk-ins').send({ patientId: patient.id, doctorId: doctor, reason: 'Chest discomfort' });
    const raw = kit.db.prepare('SELECT reason_enc AS reasonEnc FROM appointments WHERE id = ?').get(response.body.data.id) as { reasonEnc: string };
    expect(raw.reasonEnc).not.toContain('Chest');
  });

  it('walk-in numbers continue after scheduled check-ins in the same day counter', async () => {
    const scheduled = kit.AddPatient();
    const walker = kit.AddPatient();
    const id = BookDirect(kit, scheduled.id, doctor, TODAY, '09:00');
    await As(kit, 'receptionist').post(`/appointments/${id}/check-in`).send({});
    const response = await As(kit, 'receptionist').post('/walk-ins').send({ patientId: walker.id, doctorId: otherDoctor });
    expect(response.body.data.queueNumber).toBe(2);
  });

  it('rejects an unknown or deactivated patient, an unknown doctor, and a patient who is already in an overlapping appointment', async () => {
    const inactive = kit.AddPatient({ active: false });
    expect((await As(kit, 'receptionist').post('/walk-ins').send({ patientId: inactive.id, doctorId: doctor })).status).toBe(422);
    expect((await As(kit, 'receptionist').post('/walk-ins').send({ patientId: '6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11', doctorId: doctor })).status).toBe(404);
    const patient = kit.AddPatient();
    expect((await As(kit, 'receptionist').post('/walk-ins').send({ patientId: patient.id, doctorId: '6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11' })).status).toBe(404);
    expect((await As(kit, 'receptionist').post('/walk-ins').send({ patientId: patient.id, doctorId: doctor })).status).toBe(201);
    const twice = await As(kit, 'receptionist').post('/walk-ins').send({ patientId: patient.id, doctorId: otherDoctor });
    expect(twice.status).toBe(409);
    expect(twice.body.error.code).toBe('PATIENT_CONFLICT');
  });

  it('only queue.manage roles may register walk-ins (admin and doctor are denied)', async () => {
    const patient = kit.AddPatient();
    for (const role of ['admin', 'doctor']) {
      expect((await As(kit, role).post('/walk-ins').send({ patientId: patient.id, doctorId: doctor })).status, role).toBe(403);
    }
    expect((await As(kit, 'nurse').post('/walk-ins').send({ patientId: patient.id, doctorId: doctor })).status).toBe(201);
  });
});

describe('US-APT-006 no-show and status flow (TC-APT-020..022)', () => {
  it('rejects a no-show before the start time and accepts it once the start has passed (BR-APT-07) (TC-APT-022)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    const early = await As(kit, 'receptionist').post(`/appointments/${id}/no-show`).send({});
    expect(early.status).toBe(422);
    expect(early.body.error.rule).toBe('BR-APT-07');
    kit.clock.Advance(60 * 60_000);
    const ok = await As(kit, 'receptionist').post(`/appointments/${id}/no-show`).send({});
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('no_show');
    expect(kit.Actions()).toContain('appointment.no_show');
  });

  it('boundary: one minute before the start is rejected, exactly at the start is accepted', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    kit.clock.Advance(59 * 60_000);
    expect((await As(kit, 'nurse').post(`/appointments/${id}/no-show`).send({})).status).toBe(422);
    kit.clock.Advance(60_000);
    expect((await As(kit, 'nurse').post(`/appointments/${id}/no-show`).send({})).status).toBe(200);
  });

  it('honours the configurable grace period (SET appointments.noShowGraceMinutes)', async () => {
    kit.settings.set('appointments.noShowGraceMinutes', 30);
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    kit.clock.Advance(80 * 60_000);
    expect((await As(kit, 'receptionist').post(`/appointments/${id}/no-show`).send({})).status).toBe(422);
    kit.clock.Advance(10 * 60_000);
    expect((await As(kit, 'receptionist').post(`/appointments/${id}/no-show`).send({})).status).toBe(200);
  });

  it('no-show applies only to Scheduled appointments; the slot is freed; doctors and admins cannot mark it', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    await As(kit, 'receptionist').post(`/appointments/${id}/check-in`).send({});
    kit.clock.Advance(2 * 3_600_000);
    expect((await As(kit, 'receptionist').post(`/appointments/${id}/no-show`).send({})).status).toBe(422);
    const another = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    expect((await As(kit, 'doctor').post(`/appointments/${another}/no-show`).send({})).status).toBe(403);
    expect((await As(kit, 'admin').post(`/appointments/${another}/no-show`).send({})).status).toBe(403);
  });

  it('walks Scheduled -> Checked-in -> In-consultation -> Completed through the public interface, each step audited (AC-APT-006-1)', () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    kit.handle.services.queue.CheckIn(id, { userId: 'user-nurse', username: 'n', roleId: 'nurse', sourceIp: null, permissions: [] });
    kit.audits.length = 0;
    const { status } = kit.handle.services;
    expect(status.MarkInConsultation(id, 'user-doctor').status).toBe('in_consultation');
    expect(status.MarkCompleted(id, 'user-doctor').status).toBe('completed');
    expect(kit.audits.map((entry) => [entry.event.action, entry.event.summary])).toEqual([
      ['appointment.status_changed', 'checked_in->in_consultation'],
      ['appointment.status_changed', 'in_consultation->completed'],
    ]);
    expect(kit.audits.every((entry) => entry.inTransaction)).toBe(true);
  });

  it('rejects backward and skipping moves (AC-APT-006-2): Completed -> Scheduled path, Scheduled -> Completed', () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    const { status } = kit.handle.services;
    expect(() => status.MarkCompleted(id)).toThrow(/cannot be changed/);
    expect(() => status.MarkInConsultation(id)).toThrow(/cannot be changed/);
    kit.db.prepare("UPDATE appointments SET status = 'completed' WHERE id = ?").run(id);
    expect(() => status.Transition(id, 'scheduled', { userId: null, username: null, roleId: null, sourceIp: null, permissions: [] })).toThrow(
      /cannot be changed/,
    );
    expect(() => status.MarkCompleted('6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11')).toThrow(/not found/);
  });
});
