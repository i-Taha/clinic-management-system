import { describe, expect, it } from 'vitest';
import { AppError } from '../../../shared/http';
import { AppointmentStatusMachine, StatusLabel } from '../service/appointment-status-machine';
import { APPOINTMENT_STATUSES, type AppointmentStatus } from '../types/appointment-types';

const ALLOWED: Array<[AppointmentStatus, AppointmentStatus]> = [
  ['scheduled', 'checked_in'],
  ['scheduled', 'cancelled'],
  ['scheduled', 'no_show'],
  ['checked_in', 'in_consultation'],
  ['in_consultation', 'completed'],
];

describe('AppointmentStatusMachine (BR-APT-06, TC-APT-020/021)', () => {
  it.each(ALLOWED)('allows %s -> %s', (from, to) => {
    expect(AppointmentStatusMachine.CanTransition(from, to)).toBe(true);
    expect(() => AppointmentStatusMachine.Assert(from, to)).not.toThrow();
  });

  it('rejects every transition that is not in the allowed list (full matrix)', () => {
    for (const from of APPOINTMENT_STATUSES) {
      for (const to of APPOINTMENT_STATUSES) {
        const expected = ALLOWED.some(([allowedFrom, allowedTo]) => allowedFrom === from && allowedTo === to);
        expect(AppointmentStatusMachine.CanTransition(from, to), `${from} -> ${to}`).toBe(expected);
      }
    }
  });

  it('never moves backwards: Completed -> Scheduled is a 422 BR-APT-06 (TC-APT-021)', () => {
    try {
      AppointmentStatusMachine.Assert('completed', 'scheduled');
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).status).toBe(422);
      expect((error as AppError).extra).toEqual({ rule: 'BR-APT-06' });
      expect((error as AppError).message).toContain('Completed');
    }
  });

  it('terminal states have no next statuses', () => {
    for (const terminal of ['completed', 'cancelled', 'no_show'] as const) {
      expect(AppointmentStatusMachine.NextStatuses(terminal)).toEqual([]);
    }
    expect(StatusLabel('in_consultation')).toBe('In-consultation');
  });
});
