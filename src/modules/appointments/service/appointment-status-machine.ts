import { AppError } from '../../../shared/http';
import type { AppointmentStatus } from '../types/appointment-types';

/** BR-APT-06: Scheduled -> Checked-in -> In-consultation -> Completed; Scheduled -> Cancelled | No-show; no backward moves. */
const TRANSITIONS: ReadonlyMap<AppointmentStatus, readonly AppointmentStatus[]> = new Map([
  ['scheduled', ['checked_in', 'cancelled', 'no_show']],
  ['checked_in', ['in_consultation']],
  ['in_consultation', ['completed']],
  ['completed', []],
  ['cancelled', []],
  ['no_show', []],
]);

const LABELS: ReadonlyMap<AppointmentStatus, string> = new Map([
  ['scheduled', 'Scheduled'],
  ['checked_in', 'Checked-in'],
  ['in_consultation', 'In-consultation'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
  ['no_show', 'No-show'],
]);

export function StatusLabel(status: AppointmentStatus): string {
  return LABELS.get(status) ?? status;
}

export const AppointmentStatusMachine = {
  CanTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
    return this.NextStatuses(from).includes(to);
  },

  NextStatuses(from: AppointmentStatus): readonly AppointmentStatus[] {
    return TRANSITIONS.get(from) ?? [];
  },

  /** Throws a 422 BR-APT-06 error naming both states when the move is not allowed. */
  Assert(from: AppointmentStatus, to: AppointmentStatus): void {
    if (!this.CanTransition(from, to)) {
      throw AppError.BusinessRule(
        'BR-APT-06',
        `An appointment that is ${StatusLabel(from)} cannot be changed to ${StatusLabel(to)}.`,
      );
    }
  },
};
