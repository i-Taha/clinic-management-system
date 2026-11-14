/**
 * Clinic-local time helpers. Weekly availability is expressed in the clinic's wall-clock time (the machine's local
 * time zone: one clinic, one machine); appointments are stored as UTC ISO-8601 instants.
 */
const MS_PER_MINUTE = 60_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CLOCK_TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

function Pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function IsIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const probe = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return ToLocalDate(probe) === value;
}

export function IsClockTime(value: string): boolean {
  return CLOCK_TIME.test(value);
}

export function ToLocalDate(date: Date): string {
  return `${date.getFullYear()}-${Pad(date.getMonth() + 1)}-${Pad(date.getDate())}`;
}

export function ToLocalTime(date: Date): string {
  return `${Pad(date.getHours())}:${Pad(date.getMinutes())}`;
}

/** Local wall-clock date + "HH:MM" -> instant. */
export function LocalDateTime(date: string, time: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, hours ?? 0, minutes ?? 0, 0, 0);
}

/** UTC bounds [start, end) of one local calendar day. */
export function DayBounds(date: string): { startIso: string; endIso: string } {
  const start = LocalDateTime(date, '00:00');
  const next = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  return { startIso: start.toISOString(), endIso: next.toISOString() };
}

export function Weekday(date: string): number {
  return LocalDateTime(date, '00:00').getDay();
}

export function ToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

export function AddMinutesIso(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * MS_PER_MINUTE).toISOString();
}

export function MinutesBetween(fromIso: string, toIso: string): number {
  return (new Date(toIso).getTime() - new Date(fromIso).getTime()) / MS_PER_MINUTE;
}

/** Canonical form of an instant (ms precision, Z) so string comparison in SQL is reliable. */
export function NormalizeIso(iso: string): string {
  return new Date(iso).toISOString();
}
