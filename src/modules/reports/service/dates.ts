const MS_PER_DAY = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function Pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Clinic-local calendar date of an instant (one clinic, one machine: the machine's time zone). */
export function LocalDate(date: Date): string {
  return `${date.getFullYear()}-${Pad(date.getMonth() + 1)}-${Pad(date.getDate())}`;
}

export function IsIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const probe = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return probe.toISOString().slice(0, 10) === value;
}

export function AddDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Whole days from `fromDate` to `toDate` (negative when `toDate` is earlier). */
export function DaysBetween(fromDate: string, toDate: string): number {
  return Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / MS_PER_DAY);
}
