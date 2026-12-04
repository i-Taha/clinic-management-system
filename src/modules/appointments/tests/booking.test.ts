import { beforeEach, describe, expect, it } from 'vitest';
import { As, At, BookDirect, CreateAptKit, TODAY, TOMORROW, UserIdFor, type AptKit } from './helpers/apt-test-kit';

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

async function Book(patientId: string, doctorId: string, startAt: string, reason?: string) {
  return As(kit, 'receptionist').post('/appointments').send({ patientId, doctorId, startAt, reason });
}

describe('US-APT-002 book appointment (TC-APT-005..008)', () => {
  it('books a free slot: 201, Scheduled, audited in the transaction, event after commit (AC-APT-002-1)', async () => {
    const patient = kit.AddPatient();
    const response = await Book(patient.id, doctor, At(TOMORROW, '09:00'), 'Annual checkup');
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      patientId: patient.id,
      doctorId: doctor,
      status: 'scheduled',
      type: 'scheduled',
      patientName: 'Anderson, Amelia',
      patientInactive: false,
      startAt: At(TOMORROW, '09:00'),
      endAt: At(TOMORROW, '09:15'),
      reason: 'Annual checkup',
    });
    const audit = kit.audits.find((entry) => entry.event.action === 'appointment.booked');
    expect(audit?.inTransaction).toBe(true);
    expect(audit?.event.entityId).toBe(response.body.data.id);
    expect(audit?.event.userId).toBe(UserIdFor('receptionist'));
    expect(JSON.stringify(audit?.event)).not.toContain('Annual checkup');
    expect(kit.published).toEqual([
      {
        name: 'AppointmentBooked',
        payload: { appointmentId: response.body.data.id, patientId: patient.id, doctorId: doctor },
      },
    ]);
  });

  it('the visit reason is stored encrypted (raw DB value is not plaintext) and decrypts on read', async () => {
    const patient = kit.AddPatient();
    const response = await Book(patient.id, doctor, At(TOMORROW, '09:00'), 'Persistent headache for a week');
    const raw = kit.db.prepare('SELECT reason_enc AS reasonEnc FROM appointments WHERE id = ?').get(response.body.data.id) as {
      reasonEnc: string;
    };
    expect(raw.reasonEnc).toBeTruthy();
    expect(raw.reasonEnc).not.toContain('headache');
    const read = await As(kit, 'doctor').get(`/appointments/${response.body.data.id}`);
    expect(read.body.data.reason).toBe('Persistent headache for a week');
    expect(kit.Actions()).toContain('appointment.read');
  });

  it('rejects a slot in the past with BR-APT-04 (AC-APT-002-2) (TC-APT-006)', async () => {
    const patient = kit.AddPatient();
    kit.clock.Advance(2 * 3_600_000);
    const response = await Book(patient.id, doctor, At(TODAY, '09:00'));
    expect(response.status).toBe(422);
    expect(response.body.error.message).toContain('future');
    expect(response.body.error.rule).toBe('BR-APT-04');
  });

  it('boundary: a slot exactly at "now" is rejected, one minute later (aligned) is accepted', async () => {
    const patient = kit.AddPatient();
    kit.clock.Advance(60 * 60_000);
    const atNow = await Book(patient.id, doctor, At(TODAY, '09:00'));
    expect(atNow.status).toBe(422);
    const next = await Book(patient.id, doctor, At(TODAY, '09:15'));
    expect(next.status).toBe(201);
  });

  it('rejects a deactivated patient with BR-APT-08 and an unknown patient with 404 (AC-APT-002-3) (TC-PAT-021) (TC-APT-023)', async () => {
    const inactive = kit.AddPatient({ active: false });
    const response = await Book(inactive.id, doctor, At(TOMORROW, '09:00'));
    expect(response.status).toBe(422);
    expect(response.body.error.message).toContain('deactivated');
    const unknown = await Book('6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11', doctor, At(TOMORROW, '09:00'));
    expect(unknown.status).toBe(404);
  });

  it('rejects an unknown doctor with 404', async () => {
    const patient = kit.AddPatient();
    const response = await Book(patient.id, '6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11', At(TOMORROW, '09:00'));
    expect(response.status).toBe(404);
  });

  it('rejects slots outside availability: before opening, after closing, weekend, misaligned (AC-APT-002-4) (TC-APT-007)', async () => {
    const patient = kit.AddPatient();
    for (const [date, time] of [
      [TOMORROW, '08:45'],
      [TOMORROW, '12:00'],
      [TOMORROW, '09:10'],
      ['2026-11-21', '10:00'],
    ] as const) {
      const response = await Book(patient.id, doctor, At(date, time));
      expect(response.status, `${date} ${time}`).toBe(422);
      expect(response.body.error.message).toContain('not available');
    }
  });

  it('rejects an instant with seconds (not on the slot grid)', async () => {
    const patient = kit.AddPatient();
    const startAt = new Date(new Date(At(TOMORROW, '09:00')).getTime() + 30_000).toISOString();
    const response = await Book(patient.id, doctor, startAt);
    expect(response.status).toBe(422);
  });

  it('boundary: first and last slot of the day are bookable, the slot after the last is not (TC-APT-008)', async () => {
    const first = kit.AddPatient();
    const second = kit.AddPatient();
    expect((await Book(first.id, doctor, At(TOMORROW, '09:00'))).status).toBe(201);
    expect((await Book(second.id, doctor, At(TOMORROW, '11:45'))).status).toBe(201);
    expect((await Book(second.id, doctor, At(TOMORROW, '12:00'))).status).toBe(422);
  });

  it('a slot covered by time off cannot be booked', async () => {
    const patient = kit.AddPatient();
    await As(kit, 'admin')
      .post(`/doctors/${doctor}/time-off`)
      .send({ startsAt: At(TOMORROW, '09:00'), endsAt: At(TOMORROW, '10:00') });
    const response = await Book(patient.id, doctor, At(TOMORROW, '09:30'));
    expect(response.status).toBe(422);
  });

  it('strict validation: unknown keys, bad ids, bad instants and overlong reasons are 400', async () => {
    const patient = kit.AddPatient();
    const cases = [
      { patientId: patient.id, doctorId: doctor, startAt: At(TOMORROW, '09:00'), extra: 1 },
      { patientId: 'x', doctorId: doctor, startAt: At(TOMORROW, '09:00') },
      { patientId: patient.id, doctorId: doctor, startAt: 'tomorrow' },
      { patientId: patient.id, doctorId: doctor, startAt: At(TOMORROW, '09:00'), reason: 'x'.repeat(501) },
      { doctorId: doctor, startAt: At(TOMORROW, '09:00') },
    ];
    for (const body of cases) {
      const response = await As(kit, 'receptionist').post('/appointments').send(body);
      expect(response.status, JSON.stringify(body)).toBe(400);
    }
  });

  it('only receptionists may book: doctor, nurse and admin get 403', async () => {
    const patient = kit.AddPatient();
    for (const role of ['doctor', 'nurse', 'admin', 'billing_clerk']) {
      const response = await As(kit, role)
        .post('/appointments')
        .send({ patientId: patient.id, doctorId: doctor, startAt: At(TOMORROW, '09:00') });
      expect(response.status, role).toBe(403);
    }
  });

  it('rolls back the appointment when the audit write fails (audit is inside the transaction) (TC-AUD-015)', async () => {
    const patient = kit.AddPatient();
    const original = kit.ctx.ports.audit.Record;
    kit.ctx.ports.audit.Record = () => {
      throw new Error('audit unavailable');
    };
    const response = await Book(patient.id, doctor, At(TOMORROW, '09:00'));
    kit.ctx.ports.audit.Record = original;
    expect(response.status).toBe(500);
    const count = kit.db.prepare('SELECT COUNT(*) AS n FROM appointments').get() as { n: number };
    expect(count.n).toBe(0);
    expect(kit.published).toEqual([]);
  });
});

describe('US-APT-004 conflict prevention (TC-APT-013..015)', () => {
  it('same doctor and time: the second booking gets 409 SLOT_CONFLICT (AC-APT-004-1)', async () => {
    const first = kit.AddPatient();
    const second = kit.AddPatient();
    expect((await Book(first.id, doctor, At(TOMORROW, '10:00'))).status).toBe(201);
    const response = await Book(second.id, doctor, At(TOMORROW, '10:00'));
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('SLOT_CONFLICT');
    const count = kit.db.prepare('SELECT COUNT(*) AS n FROM appointments').get() as { n: number };
    expect(count.n).toBe(1);
  });

  it('two simultaneous requests for one slot: exactly one 201 and one 409, no duplicate row (TC-APT-015)', async () => {
    const first = kit.AddPatient();
    const second = kit.AddPatient();
    const [left, right] = await Promise.all([
      Book(first.id, doctor, At(TOMORROW, '10:15')),
      Book(second.id, doctor, At(TOMORROW, '10:15')),
    ]);
    expect([left.status, right.status].sort()).toEqual([201, 409]);
    const count = kit.db
      .prepare("SELECT COUNT(*) AS n FROM appointments WHERE doctor_id = ? AND start_at = ?")
      .get(doctor, At(TOMORROW, '10:15')) as { n: number };
    expect(count.n).toBe(1);
  });

  it('the database unique index is a hard backstop for the doctor slot (BR-APT-02)', () => {
    const first = kit.AddPatient();
    const second = kit.AddPatient();
    BookDirect(kit, first.id, doctor, TOMORROW, '10:30');
    expect(() =>
      kit.db
        .prepare(
          `INSERT INTO appointments (id, patient_id, doctor_id, start_at, end_at, appointment_type, status, created_at,
             created_by, updated_at, updated_by) VALUES ('dup', ?, ?, ?, ?, 'scheduled', 'scheduled', 'n', ?, 'n', ?)`,
        )
        .run(second.id, doctor, At(TOMORROW, '10:30'), At(TOMORROW, '10:45'), UserIdFor('admin'), UserIdFor('admin')),
    ).toThrow(/UNIQUE/);
  });

  it('a cancelled appointment frees the slot for a new booking', async () => {
    const first = kit.AddPatient();
    const second = kit.AddPatient();
    const id = BookDirect(kit, first.id, doctor, TOMORROW, '10:00');
    await As(kit, 'receptionist').post(`/appointments/${id}/cancel`).send({ reason: 'Patient called' });
    expect((await Book(second.id, doctor, At(TOMORROW, '10:00'))).status).toBe(201);
  });

  it('same patient with another doctor at the same or an overlapping time is rejected (AC-APT-004-2) (TC-APT-014)', async () => {
    const patient = kit.AddPatient();
    expect((await Book(patient.id, doctor, At(TOMORROW, '10:00'))).status).toBe(201);
    const same = await Book(patient.id, otherDoctor, At(TOMORROW, '10:00'));
    expect(same.status).toBe(409);
    expect(same.body.error.code).toBe('PATIENT_CONFLICT');
  });

  it('overlap with different slot lengths is detected (30 min slot vs 15 min slot inside it)', async () => {
    kit.OpenDoctor(otherDoctor, [{ weekday: 2, startTime: '09:00', endTime: '12:00', slotMinutes: 30, effectiveFrom: '2026-01-01' }]);
    const patient = kit.AddPatient();
    expect((await Book(patient.id, otherDoctor, At(TOMORROW, '10:00'))).status).toBe(201);
    const overlapping = await Book(patient.id, doctor, At(TOMORROW, '10:15'));
    expect(overlapping.status).toBe(409);
  });

  it('boundary: adjacent back-to-back slots for the same patient and doctor are both accepted (AC-APT-004-3) (TC-APT-025)', async () => {
    const patient = kit.AddPatient();
    expect((await Book(patient.id, doctor, At(TOMORROW, '10:00'))).status).toBe(201);
    expect((await Book(patient.id, doctor, At(TOMORROW, '10:15'))).status).toBe(201);
    expect((await Book(patient.id, otherDoctor, At(TOMORROW, '10:30'))).status).toBe(201);
  });
});

describe('US-APT-003 reschedule and cancel (TC-APT-009..012)', () => {
  it('reschedules to a free slot: new linked appointment, old one cancelled and slot freed (AC-APT-003-1)', async () => {
    const patient = kit.AddPatient();
    const oldId = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    kit.audits.length = 0;
    const response = await As(kit, 'receptionist')
      .post(`/appointments/${oldId}/reschedule`)
      .send({ startAt: At(TOMORROW, '11:00') });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      rescheduledFromId: oldId,
      status: 'scheduled',
      startAt: At(TOMORROW, '11:00'),
      reason: 'checkup',
    });
    const old = await As(kit, 'receptionist').get(`/appointments/${oldId}`);
    expect(old.body.data).toMatchObject({ status: 'cancelled', cancelReason: 'Rescheduled' });
    expect(kit.Actions()).toContain('appointment.rescheduled');
    expect(kit.published.at(-1)).toEqual({
      name: 'AppointmentRescheduled',
      payload: { appointmentId: response.body.data.id, previousAppointmentId: oldId },
    });
    const freed = await As(kit, 'receptionist').get(`/doctors/${doctor}/slots?date=${TOMORROW}`);
    expect(freed.body.data.some((slot: { startAt: string }) => slot.startAt === At(TOMORROW, '09:00'))).toBe(true);
  });

  it('can move to another doctor, and into the adjacent slot of the same patient', async () => {
    const patient = kit.AddPatient();
    const oldId = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    const moved = await As(kit, 'receptionist')
      .post(`/appointments/${oldId}/reschedule`)
      .send({ startAt: At(TOMORROW, '09:15'), doctorId: otherDoctor });
    expect(moved.status).toBe(201);
    expect(moved.body.data.doctorId).toBe(otherDoctor);
  });

  it('a failed reschedule (conflict) leaves the original appointment untouched', async () => {
    const patient = kit.AddPatient();
    const other = kit.AddPatient();
    const oldId = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    BookDirect(kit, other.id, doctor, TOMORROW, '11:00');
    const response = await As(kit, 'receptionist')
      .post(`/appointments/${oldId}/reschedule`)
      .send({ startAt: At(TOMORROW, '11:00') });
    expect(response.status).toBe(409);
    const old = kit.handle.services.appointments.Get(oldId, {
      userId: 'u',
      username: 'u',
      roleId: 'r',
      sourceIp: null,
      permissions: [],
    });
    expect(old.status).toBe('scheduled');
  });

  it('rescheduling into the past or outside availability is rejected', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    const past = await As(kit, 'receptionist').post(`/appointments/${id}/reschedule`).send({ startAt: At(TODAY, '07:00') });
    expect(past.status).toBe(422);
    const closed = await As(kit, 'receptionist').post(`/appointments/${id}/reschedule`).send({ startAt: At(TOMORROW, '13:00') });
    expect(closed.status).toBe(422);
  });

  it('only Scheduled appointments can be rescheduled; unknown id is 404 (TC-APT-012)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    kit.db.prepare("UPDATE appointments SET status = 'completed' WHERE id = ?").run(id);
    const response = await As(kit, 'receptionist').post(`/appointments/${id}/reschedule`).send({ startAt: At(TOMORROW, '10:00') });
    expect(response.status).toBe(422);
    expect(response.body.error.message).toContain('Scheduled');
    const unknown = await As(kit, 'receptionist')
      .post('/appointments/6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11/reschedule')
      .send({ startAt: At(TOMORROW, '10:00') });
    expect(unknown.status).toBe(404);
  });

  it('cancels with a reason: Cancelled, reason stored, audited with the reason, event emitted (AC-APT-003-2)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    kit.published.length = 0;
    const response = await As(kit, 'receptionist').post(`/appointments/${id}/cancel`).send({ reason: '  Patient called to cancel  ' });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: 'cancelled', cancelReason: 'Patient called to cancel' });
    expect(response.body.data.cancelledAt).toBeTruthy();
    const audit = kit.audits.find((entry) => entry.event.action === 'appointment.cancelled');
    expect(audit?.event.reason).toBe('Patient called to cancel');
    expect(audit?.inTransaction).toBe(true);
    expect(kit.published).toEqual([{ name: 'AppointmentCancelled', payload: { appointmentId: id } }]);
  });

  it('Admin may cancel too (appointments.cancel)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    const response = await As(kit, 'admin').post(`/appointments/${id}/cancel`).send({ reason: 'Clinic closed' });
    expect(response.status).toBe(200);
  });

  it('requires a reason: missing, empty and whitespace-only are 400 with a field error (TC-APT-011)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    for (const body of [{}, { reason: '' }, { reason: '   ' }]) {
      const response = await As(kit, 'receptionist').post(`/appointments/${id}/cancel`).send(body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(response.body.error.fieldErrors.reason).toBeDefined();
    }
    const tooLong = await As(kit, 'receptionist').post(`/appointments/${id}/cancel`).send({ reason: 'x'.repeat(501) });
    expect(tooLong.status).toBe(400);
  });

  it('a Completed appointment cannot be cancelled; a Cancelled one cannot be cancelled again (AC-APT-003-3) (TC-APT-024)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    kit.db.prepare("UPDATE appointments SET status = 'completed' WHERE id = ?").run(id);
    const completed = await As(kit, 'receptionist').post(`/appointments/${id}/cancel`).send({ reason: 'Too late' });
    expect(completed.status).toBe(422);
    const second = BookDirect(kit, patient.id, doctor, TOMORROW, '10:00');
    await As(kit, 'receptionist').post(`/appointments/${second}/cancel`).send({ reason: 'First' });
    const again = await As(kit, 'receptionist').post(`/appointments/${second}/cancel`).send({ reason: 'Again' });
    expect(again.status).toBe(422);
  });

  it('nurse and doctor cannot cancel (403)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    for (const role of ['nurse', 'doctor']) {
      const response = await As(kit, role).post(`/appointments/${id}/cancel`).send({ reason: 'x' });
      expect(response.status, role).toBe(403);
    }
  });

  it('cancellation cut-off is disabled by default and enforced when configured (BR-APT-05, open question)', async () => {
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
    kit.settings.set('appointments.cancellationCutoffMinutes', 120);
    const blocked = await As(kit, 'receptionist').post(`/appointments/${id}/cancel`).send({ reason: 'Late' });
    expect(blocked.status).toBe(422);
    kit.settings.set('appointments.cancellationCutoffMinutes', 0);
    const allowed = await As(kit, 'receptionist').post(`/appointments/${id}/cancel`).send({ reason: 'Late' });
    expect(allowed.status).toBe(200);
  });
});

describe('listing and reading', () => {
  it('lists by date, doctor, patient and status; lists omit the reason (minimum necessary) and are audited', async () => {
    const patient = kit.AddPatient();
    const other = kit.AddPatient({ name: 'Brown, Ben' });
    BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    BookDirect(kit, other.id, otherDoctor, TOMORROW, '09:00');
    kit.audits.length = 0;
    const day = await As(kit, 'doctor').get(`/appointments?date=${TOMORROW}`);
    expect(day.body.data).toHaveLength(2);
    expect(day.body.data[0]).not.toHaveProperty('reason');
    expect(kit.audits.map((entry) => entry.event.action)).toEqual(['appointment.list']);
    expect((await As(kit, 'doctor').get(`/appointments?date=${TOMORROW}&doctorId=${doctor}`)).body.data).toHaveLength(1);
    expect((await As(kit, 'doctor').get(`/appointments?patientId=${other.id}`)).body.data[0].patientName).toBe('Brown, Ben');
    expect((await As(kit, 'doctor').get('/appointments?status=cancelled')).body.data).toHaveLength(0);
    expect((await As(kit, 'doctor').get(`/appointments?from=${TOMORROW}&to=${TOMORROW}`)).body.data).toHaveLength(2);
  });

  it('pages the list (PERF-01): total and hasMore in meta, default page size 50, no silent cap', async () => {
    const times = ['09:00', '09:15', '09:30', '09:45', '10:00'];
    for (const time of times) BookDirect(kit, kit.AddPatient().id, doctor, TOMORROW, time);
    const first = await As(kit, 'doctor').get(`/appointments?date=${TOMORROW}&doctorId=${doctor}&pageSize=2`);
    expect(first.body.data.map((row: { startAt: string }) => row.startAt)).toEqual([At(TOMORROW, '09:00'), At(TOMORROW, '09:15')]);
    expect(first.body.meta).toMatchObject({ page: 1, pageSize: 2, total: 5, hasMore: true });
    const last = await As(kit, 'doctor').get(`/appointments?date=${TOMORROW}&doctorId=${doctor}&pageSize=2&page=3`);
    expect(last.body.data).toHaveLength(1);
    expect(last.body.meta).toMatchObject({ page: 3, total: 5, hasMore: false });
    const beyond = await As(kit, 'doctor').get(`/appointments?date=${TOMORROW}&doctorId=${doctor}&pageSize=2&page=9`);
    expect(beyond.body.data).toEqual([]);
    expect(beyond.body.meta).toMatchObject({ total: 5, hasMore: false });
    const all = await As(kit, 'doctor').get(`/appointments?date=${TOMORROW}&doctorId=${doctor}`);
    expect(all.body.data).toHaveLength(5);
    expect(all.body.meta).toMatchObject({ page: 1, pageSize: 50, total: 5, hasMore: false });
  });

  it('validates query parameters (unknown key, bad status, date with from/to, inverted range)', async () => {
    for (const query of ['unknown=1', 'page=0', 'pageSize=0', 'pageSize=201', 'pageSize=abc', 'status=weird', `date=${TOMORROW}&from=${TOMORROW}`, `from=${TOMORROW}&to=${TODAY}`, 'date=2026-13-01']) {
      const response = await As(kit, 'doctor').get(`/appointments?${query}`);
      expect(response.status, query).toBe(400);
    }
  });

  it('GET unknown id is 404; deactivated patients are flagged on future appointments', async () => {
    expect((await As(kit, 'doctor').get('/appointments/6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11')).status).toBe(404);
    const patient = kit.AddPatient();
    const id = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    kit.patients.get(patient.id)!.active = false;
    const read = await As(kit, 'doctor').get(`/appointments/${id}`);
    expect(read.body.data.patientInactive).toBe(true);
  });
});
