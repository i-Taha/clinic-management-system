import { beforeEach, describe, expect, it } from 'vitest';
import * as publicApi from '..';
import { SYSTEM_ACTOR } from '../types/appointment-types';
import { At, BookDirect, CreateAptKit, TODAY, TOMORROW, type AptKit } from './helpers/apt-test-kit';

let kit: AptKit;
let doctor: string;

beforeEach(() => {
  kit = CreateAptKit();
  doctor = kit.doctorIds[0] as string;
  kit.OpenDoctor(doctor);
});

function CheckedIn(): string {
  const patient = kit.AddPatient();
  const id = BookDirect(kit, patient.id, doctor, TODAY, '09:00');
  kit.handle.services.queue.CheckIn(id, SYSTEM_ACTOR_WITH_USER);
  kit.audits.length = 0;
  return id;
}

const SYSTEM_ACTOR_WITH_USER = {
  ...SYSTEM_ACTOR,
  userId: 'user-nurse',
  username: 'nurse-user',
  roleId: 'nurse',
};

function StatusOf(id: string): string {
  return (kit.db.prepare('SELECT status FROM appointments WHERE id = ?').get(id) as { status: string }).status;
}

describe('consumed events', () => {
  it('VisitStarted moves a Checked-in appointment to In-consultation (system actor audit, updated_by kept)', () => {
    const id = CheckedIn();
    kit.bus.Publish('VisitStarted', { visitId: 'v1', appointmentId: id, patientId: 'p' });
    expect(StatusOf(id)).toBe('in_consultation');
    expect(kit.audits[0]?.event).toMatchObject({ action: 'appointment.status_changed', userId: null, username: 'system' });
    const row = kit.db.prepare('SELECT updated_by AS updatedBy FROM appointments WHERE id = ?').get(id) as { updatedBy: string };
    expect(row.updatedBy).toBe('user-nurse');
  });

  it('VisitCompleted completes the appointment and is idempotent on redelivery', () => {
    const id = CheckedIn();
    kit.bus.Publish('VisitStarted', { visitId: 'v1', appointmentId: id, patientId: 'p' });
    kit.bus.Publish('VisitCompleted', { visitId: 'v1', appointmentId: id, patientId: 'p' });
    expect(StatusOf(id)).toBe('completed');
    const auditsAfterFirst = kit.audits.length;
    const repeat = kit.bus.Publish('VisitCompleted', { visitId: 'v1', appointmentId: id, patientId: 'p' });
    expect(repeat.failed).toBe(0);
    expect(StatusOf(id)).toBe('completed');
    expect(kit.audits.length).toBe(auditsAfterFirst);
  });

  it('ignores visits without an appointment, unknown appointments and moves the state machine forbids (no throw)', () => {
    const patient = kit.AddPatient();
    const scheduled = BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    const results = [
      kit.bus.Publish('VisitStarted', { visitId: 'v', appointmentId: null, patientId: 'p' }),
      kit.bus.Publish('VisitStarted', { visitId: 'v', appointmentId: '6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11', patientId: 'p' }),
      kit.bus.Publish('VisitCompleted', { visitId: 'v', appointmentId: scheduled, patientId: 'p' }),
    ];
    expect(results.every((result) => result.failed === 0)).toBe(true);
    expect(StatusOf(scheduled)).toBe('scheduled');
  });

  it('PatientDeactivated flags future appointments with an audit row and cancels nothing; new bookings are blocked', async () => {
    const patient = kit.AddPatient();
    BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    BookDirect(kit, patient.id, doctor, TOMORROW, '10:00');
    kit.audits.length = 0;
    kit.patients.get(patient.id)!.active = false;
    kit.bus.Publish('PatientDeactivated', { patientId: patient.id });
    expect(kit.audits[0]?.event).toMatchObject({
      action: 'appointment.patient_deactivated_flagged',
      entityId: patient.id,
      summary: 'futureAppointments=2',
    });
    const statuses = kit.db.prepare('SELECT status FROM appointments').all() as Array<{ status: string }>;
    expect(statuses.every((row) => row.status === 'scheduled')).toBe(true);
    expect(() => kit.handle.services.appointments.Book({ patientId: patient.id, doctorId: doctor, startAt: At(TOMORROW, '11:00') }, SYSTEM_ACTOR_WITH_USER)).toThrow(/deactivated/);
  });

  it('PatientDeactivated without future appointments writes nothing', () => {
    const patient = kit.AddPatient();
    kit.bus.Publish('PatientDeactivated', { patientId: patient.id });
    expect(kit.audits).toEqual([]);
  });
});

describe('public interface (component-design M3)', () => {
  it('exports exactly the documented functions and the manifest', () => {
    expect(Object.keys(publicApi).sort()).toEqual(
      ['CreateModule', 'GetAppointment', 'ListDoctorDay', 'MarkCompleted', 'MarkInConsultation', 'manifest'].sort(),
    );
    expect(publicApi.manifest.code).toBe('APT');
  });

  it('throws a clear error before the module is initialised', () => {
    expect(() => publicApi.GetAppointment('x')).toThrow(/not initialized/);
  });

  it('works after CreateModule: GetAppointment (PHI-free), ListDoctorDay, MarkInConsultation, MarkCompleted', () => {
    const module = publicApi.CreateModule(kit.ctx);
    expect(module.code).toBe('APT');
    expect(module.subscriptions?.map((entry) => entry.event).sort()).toEqual(['PatientDeactivated', 'VisitCompleted', 'VisitStarted']);
    const id = CheckedIn();
    const summary = publicApi.GetAppointment(id);
    expect(summary).toMatchObject({ id, doctorId: doctor, status: 'checked_in', queueNumber: 1, type: 'scheduled' });
    expect(Object.keys(summary ?? {})).not.toContain('reason');
    expect(publicApi.ListDoctorDay(doctor, TODAY).map((entry) => entry.id)).toEqual([id]);
    expect(publicApi.ListDoctorDay(doctor, TOMORROW)).toEqual([]);
    expect(publicApi.MarkInConsultation(id).status).toBe('in_consultation');
    expect(publicApi.MarkCompleted(id).status).toBe('completed');
    expect(publicApi.GetAppointment('6f1f2f4e-2d54-4c1e-9f55-7a7f0c0f9a11')).toBeNull();
    module.Shutdown?.();
    expect(() => publicApi.GetAppointment(id)).toThrow(/not initialized/);
  });

  it('the future-appointment check handed to PAT sees only Scheduled future appointments (BR-PAT-05)', () => {
    const patient = kit.AddPatient();
    const { appointments } = kit.handle.services.deps;
    expect(appointments.ListFutureActiveForPatient(kit.db, patient.id, kit.clock.NowIso())).toEqual([]);
    BookDirect(kit, patient.id, doctor, TOMORROW, '09:00');
    expect(appointments.ListFutureActiveForPatient(kit.db, patient.id, kit.clock.NowIso())).toHaveLength(1);
  });
});
