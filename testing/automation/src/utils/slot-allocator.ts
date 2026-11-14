import { DataProvider } from '../data/DataProvider';

let counter = 0;

function IsWeekday(date: Date): boolean {
  return date.getDay() !== 0 && date.getDay() !== 6;
}

/** Nth working weekday after today (Mon-Fri, the demo doctor schedule). */
export function NthWeekdayFromToday(offset: number): Date {
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  let moved = 0;
  while (moved < offset) {
    cursor.setDate(cursor.getDate() + 1);
    if (IsWeekday(cursor)) moved += 1;
  }
  return cursor;
}

export function ToLocalIsoDate(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface AppointmentSlot {
  /** Local calendar date yyyy-mm-dd. */
  date: string;
  /** Local time HH:MM. */
  time: string;
  /** UTC ISO timestamp the API and the slot radio buttons use. */
  startAt: string;
}

/**
 * Hands out a bookable slot that no other test (worker) uses: each worker owns a block of
 * `slotsPerWorker` consecutive slots starting at the `firstWeekdayOffset`-th weekday from today.
 */
export function AllocateSlot(workerIndex: number): AppointmentSlot {
  const { slotTimes, firstWeekdayOffset, slotsPerWorker } = DataProvider.Instance().GetData().e2e;
  const sequence = workerIndex * slotsPerWorker + counter;
  counter += 1;
  const dayIndex = Math.floor(sequence / slotTimes.length);
  const time = slotTimes[sequence % slotTimes.length] as string;
  const day = NthWeekdayFromToday(firstWeekdayOffset + dayIndex);
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes, 0, 0);
  return { date: ToLocalIsoDate(day), time, startAt: start.toISOString() };
}
