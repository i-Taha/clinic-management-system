import { LocalDateTime, ToLocalDate } from '../types/time-utils';
import type { AppointmentStatus } from '../types/appointment-types';

const STATUS_LABELS: ReadonlyMap<AppointmentStatus, string> = new Map([
  ['scheduled', 'Scheduled'],
  ['checked_in', 'Checked-in'],
  ['in_consultation', 'In consultation'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
  ['no_show', 'No-show'],
]);

export function StatusText(status: AppointmentStatus): string {
  return STATUS_LABELS.get(status) ?? status;
}

export function FormatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function FormatDate(date: string): string {
  return LocalDateTime(date, '00:00').toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function FormatDateTime(iso: string): string {
  return `${new Date(iso).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} ${FormatTime(iso)}`;
}

export function TodayDate(): string {
  return ToLocalDate(new Date());
}

export function ShiftDate(date: string, days: number): string {
  const base = LocalDateTime(date, '00:00');
  return ToLocalDate(new Date(base.getFullYear(), base.getMonth(), base.getDate() + days));
}

/** Monday of the week containing `date`. */
export function WeekStart(date: string): string {
  const day = LocalDateTime(date, '00:00').getDay();
  return ShiftDate(date, day === 0 ? -6 : 1 - day);
}

export function StatusBadgeKind(status: AppointmentStatus): 'info' | 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'scheduled':
      return 'info';
    case 'checked_in':
      return 'warning';
    case 'in_consultation':
      return 'warning';
    case 'completed':
      return 'success';
    case 'cancelled':
      return 'neutral';
    default:
      return 'danger';
  }
}

export function ErrorText(caught: unknown, fallback: string): string {
  return caught instanceof Error && caught.message ? caught.message : fallback;
}
