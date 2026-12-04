import { beforeEach, describe, expect, it } from 'vitest';
import { As, At, DEFAULT_RULES, SATURDAY, TODAY, TOMORROW, type AptKit, CreateAptKit } from './helpers/apt-test-kit';

let kit: AptKit;
let doctor: string;

beforeEach(() => {
  kit = CreateAptKit();
  doctor = kit.doctorIds[0] as string;
});

const RULE = { weekday: 1, startTime: '09:00', endTime: '17:00', slotMinutes: 15, effectiveFrom: '2026-01-01' };

describe('US-APT-001 weekly schedule (TC-APT-001..003)', () => {
  it('Admin saves Mon-Fri availability; it is returned and audited in the same transaction', async () => {
    const response = await As(kit, 'admin').put(`/doctors/${doctor}/schedule`).send(DEFAULT_RULES);
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(5);
    expect(response.body.data[0]).toMatchObject({ weekday: 1, startTime: '09:00', endTime: '12:00', slotMinutes: 15 });
    const audit = kit.audits.find((entry) => entry.event.action === 'schedule.updated');
    expect(audit?.inTransaction).toBe(true);
    expect(audit?.event.summary).toBe('rules=5');
  });

  it('accepts the { rules: [...] } body shape as well', async () => {
    const response = await As(kit, 'admin').put(`/doctors/${doctor}/schedule`).send({ rules: [RULE] });
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
  });

  it('replaces the previous rules (PUT is idempotent)', async () => {
    await As(kit, 'admin').put(`/doctors/${doctor}/schedule`).send(DEFAULT_RULES);
    const second = await As(kit, 'admin').put(`/doctors/${doctor}/schedule`).send([RULE]);
    expect(second.body.data).toHaveLength(1);
    const read = await As(kit, 'receptionist').get(`/doctors/${doctor}/schedule`);
    expect(read.body.data).toHaveLength(1);
  });

  it('uses the SET default slot length when slotMinutes is omitted (BR-APT-01)', async () => {
    const { slotMinutes: _omit, ...withoutSlot } = RULE;
    kit.settings.set('appointments.defaultSlotMinutes', 20);
    const response = await As(kit, 'admin').put(`/doctors/${doctor}/schedule`).send([withoutSlot]);
    expect(response.body.data[0].slotMinutes).toBe(20);
  });

  it('falls back to 15 minutes when SET is unavailable or invalid', async () => {
    const { slotMinutes: _omit, ...withoutSlot } = RULE;
    kit.settings.set('appointments.defaultSlotMinutes', 7000);
    const response = await As(kit, 'admin').put(`/doctors/${doctor}/schedule`).send([withoutSlot]);
    expect(response.body.data[0].slotMinutes).toBe(15);
  });

  it('rejects an end time before the start time with a field error (AC-APT-001-2)', async () => {
    const response = await As(kit, 'admin')
      .put(`/doctors/${doctor}/schedule`)
      .send([{ ...RULE, startTime: '17:00', endTime: '09:00' }]);
    expect(response.status).toBe(400);
    expect(response.body.error.fieldErrors['rules.0.endTime'][0]).toContain('after the start');
  });

  it('boundary: end equal to start is rejected, one minute longer than a slot is accepted (TC-APT-003)', async () => {
    const equal = await As(kit, 'admin')
      .put(`/doctors/${doctor}/schedule`)
      .send([{ ...RULE, startTime: '09:00', endTime: '09:00' }]);
    expect(equal.status).toBe(400);
    const shortBlock = await As(kit, 'admin')
      .put(`/doctors/${doctor}/schedule`)
      .send([{ ...RULE, startTime: '09:00', endTime: '09:10' }]);
    expect(shortBlock.status).toBe(400);
    expect(shortBlock.body.error.fieldErrors['rules.0.endTime'][0]).toContain('one slot');
    const ok = await As(kit, 'admin')
      .put(`/doctors/${doctor}/schedule`)
      .send([{ ...RULE, startTime: '09:00', endTime: '09:15' }]);
    expect(ok.status).toBe(200);
  });

  it('rejects overlapping blocks on the same weekday, the second one is flagged (AC-APT-001-3) (TC-APT-002)', async () => {
    const response = await As(kit, 'admin')
      .put(`/doctors/${doctor}/schedule`)
      .send([RULE, { ...RULE, startTime: '16:00', endTime: '18:00' }]);
    expect(response.status).toBe(400);
    expect(response.body.error.fieldErrors['rules.1.startTime'][0]).toContain('overlaps');
    expect(response.body.error.fieldErrors['rules.0.startTime']).toBeUndefined();
  });

  it('allows back-to-back blocks, other weekdays and non-overlapping effective ranges', async () => {
    const response = await As(kit, 'admin')
      .put(`/doctors/${doctor}/schedule`)
      .send([
        { ...RULE, endTime: '12:00' },
        { ...RULE, startTime: '12:00', endTime: '17:00' },
        { ...RULE, weekday: 2 },
        { ...RULE, effectiveFrom: '2027-01-01', effectiveTo: '2027-12-31', startTime: '10:00' },
        { ...RULE, effectiveFrom: '2025-01-01', effectiveTo: '2025-12-31' },
      ]);
    expect(response.status).toBe(400);
    expect(Object.keys(response.body.error.fieldErrors)).toEqual(['rules.3.startTime']);
    const fixed = await As(kit, 'admin')
      .put(`/doctors/${doctor}/schedule`)
      .send([
        { ...RULE, endTime: '12:00', effectiveFrom: '2026-01-01', effectiveTo: '2026-12-31' },
        { ...RULE, startTime: '12:00', endTime: '17:00', effectiveTo: '2026-12-31' },
        { ...RULE, weekday: 2 },
        { ...RULE, effectiveFrom: '2027-01-01', startTime: '10:00' },
      ]);
    expect(fixed.status).toBe(200);
  });

  it('rejects malformed times, weekdays, unknown keys and effectiveTo before effectiveFrom', async () => {
    const bad = [
      [{ ...RULE, startTime: '9:00' }],
      [{ ...RULE, weekday: 7 }],
      [{ ...RULE, slotMinutes: 4 }],
      [{ ...RULE, slotMinutes: 121 }],
      [{ ...RULE, unknown: true }],
      [{ ...RULE, effectiveTo: '2025-12-31' }],
    ];
    for (const body of bad) {
      const response = await As(kit, 'admin').put(`/doctors/${doctor}/schedule`).send(body);
      expect(response.status, JSON.stringify(body)).toBe(400);
    }
  });

  it('404 for an unknown doctor, 400 for a malformed id', async () => {
    const unknown = await As(kit, 'admin').put('/doctors/6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11/schedule').send([RULE]);
    expect(unknown.status).toBe(404);
    const malformed = await As(kit, 'admin').put('/doctors/not-an-id/schedule').send([RULE]);
    expect(malformed.status).toBe(400);
  });

  it('non-admin roles cannot write schedules (403)', async () => {
    for (const role of ['receptionist', 'nurse', 'doctor']) {
      const response = await As(kit, role).put(`/doctors/${doctor}/schedule`).send([RULE]);
      expect(response.status, role).toBe(403);
    }
  });
});

describe('slots (TC-APT-001, TC-APT-004)', () => {
  it('generates slots by slot length inside the working hours (3 h / 15 min = 12, first 09:00, last 11:45)', async () => {
    kit.OpenDoctor(doctor);
    const response = await As(kit, 'receptionist').get(`/doctors/${doctor}/slots?date=${TOMORROW}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(12);
    expect(response.body.data[0].startAt).toBe(At(TOMORROW, '09:00'));
    expect(response.body.data[11].startAt).toBe(At(TOMORROW, '11:45'));
    expect(response.body.data[11].endAt).toBe(At(TOMORROW, '12:00'));
  });

  it('follows a 30 minute slot length', async () => {
    kit.OpenDoctor(doctor, [{ ...RULE, weekday: 2, endTime: '11:00', slotMinutes: 30 }]);
    const response = await As(kit, 'doctor').get(`/doctors/${doctor}/slots?date=${TOMORROW}`);
    expect(response.body.data.map((slot: { startAt: string }) => slot.startAt)).toEqual([
      At(TOMORROW, '09:00'),
      At(TOMORROW, '09:30'),
      At(TOMORROW, '10:00'),
      At(TOMORROW, '10:30'),
    ]);
  });

  it('returns no slots on a day without availability (Saturday) and for a drop-in partial last slot', async () => {
    kit.OpenDoctor(doctor, [{ ...RULE, weekday: 2, endTime: '09:40', slotMinutes: 15 }]);
    const saturday = await As(kit, 'nurse').get(`/doctors/${doctor}/slots?date=${SATURDAY}`);
    expect(saturday.body.data).toEqual([]);
    const tuesday = await As(kit, 'nurse').get(`/doctors/${doctor}/slots?date=${TOMORROW}`);
    expect(tuesday.body.data).toHaveLength(2);
  });

  it('hides past slots of today (a slot starting exactly now is already gone)', async () => {
    kit.OpenDoctor(doctor);
    kit.clock.Advance(90 * 60_000);
    const response = await As(kit, 'receptionist').get(`/doctors/${doctor}/slots?date=${TODAY}`);
    expect(response.body.data[0].startAt).toBe(At(TODAY, '09:45'));
  });

  it('a time-off block removes the overlapping slots (day-off exception)', async () => {
    kit.OpenDoctor(doctor);
    const timeOff = await As(kit, 'admin')
      .post(`/doctors/${doctor}/time-off`)
      .send({ startsAt: At(TOMORROW, '00:00'), endsAt: At(TOMORROW, '23:59'), reason: 'Leave' });
    expect(timeOff.status).toBe(201);
    const response = await As(kit, 'receptionist').get(`/doctors/${doctor}/slots?date=${TOMORROW}`);
    expect(response.body.data).toEqual([]);
  });

  it('partial time off removes only the overlapping slots; removing it restores them', async () => {
    kit.OpenDoctor(doctor);
    const created = await As(kit, 'admin')
      .post(`/doctors/${doctor}/time-off`)
      .send({ startsAt: At(TOMORROW, '10:00'), endsAt: At(TOMORROW, '10:30') });
    const slots = await As(kit, 'receptionist').get(`/doctors/${doctor}/slots?date=${TOMORROW}`);
    expect(slots.body.data).toHaveLength(10);
    const removal = await As(kit, 'admin').delete(`/doctors/${doctor}/time-off/${created.body.data.id}`);
    expect(removal.status).toBe(200);
    const again = await As(kit, 'receptionist').get(`/doctors/${doctor}/slots?date=${TOMORROW}`);
    expect(again.body.data).toHaveLength(12);
    expect(kit.Actions()).toContain('schedule.time_off_removed');
  });

  it('booked slots are not offered again', async () => {
    kit.OpenDoctor(doctor);
    const patient = kit.AddPatient();
    await As(kit, 'receptionist')
      .post('/appointments')
      .send({ patientId: patient.id, doctorId: doctor, startAt: At(TOMORROW, '09:15') });
    const response = await As(kit, 'receptionist').get(`/doctors/${doctor}/slots?date=${TOMORROW}`);
    expect(response.body.data).toHaveLength(11);
    expect(response.body.data.some((slot: { startAt: string }) => slot.startAt === At(TOMORROW, '09:15'))).toBe(false);
  });

  it('validates the date parameter and requires it', async () => {
    const missing = await As(kit, 'receptionist').get(`/doctors/${doctor}/slots`);
    expect(missing.status).toBe(400);
    const impossible = await As(kit, 'receptionist').get(`/doctors/${doctor}/slots?date=2026-02-30`);
    expect(impossible.status).toBe(400);
  });
});

describe('time off administration', () => {
  it('rejects end before start and unknown time-off ids, lists entries, audits add/remove', async () => {
    const bad = await As(kit, 'admin')
      .post(`/doctors/${doctor}/time-off`)
      .send({ startsAt: At(TOMORROW, '10:00'), endsAt: At(TOMORROW, '09:00') });
    expect(bad.status).toBe(400);
    expect(bad.body.error.fieldErrors.endsAt).toBeDefined();
    const created = await As(kit, 'admin')
      .post(`/doctors/${doctor}/time-off`)
      .send({ startsAt: At(TOMORROW, '09:00'), endsAt: At(TOMORROW, '10:00'), reason: 'Training' });
    expect(created.body.data.reason).toBe('Training');
    const list = await As(kit, 'admin').get(`/doctors/${doctor}/time-off`);
    expect(list.body.data).toHaveLength(1);
    const missing = await As(kit, 'admin').delete(`/doctors/${doctor}/time-off/6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11`);
    expect(missing.status).toBe(404);
    expect(kit.Actions()).toContain('schedule.time_off_added');
  });

  it('reports how many existing appointments fall inside the block without cancelling them', async () => {
    kit.OpenDoctor(doctor);
    const patient = kit.AddPatient();
    await As(kit, 'receptionist')
      .post('/appointments')
      .send({ patientId: patient.id, doctorId: doctor, startAt: At(TOMORROW, '09:00') });
    const created = await As(kit, 'admin')
      .post(`/doctors/${doctor}/time-off`)
      .send({ startsAt: At(TOMORROW, '08:00'), endsAt: At(TOMORROW, '12:00') });
    expect(created.body.data.affectedAppointments).toBe(1);
    const list = await As(kit, 'receptionist').get(`/appointments?date=${TOMORROW}`);
    expect(list.body.data[0].status).toBe('scheduled');
  });
});
