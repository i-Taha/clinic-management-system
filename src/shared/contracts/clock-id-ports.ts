import { randomUUID } from 'node:crypto';

export interface ClockPort {
  Now(): Date;
  /** ISO-8601 UTC timestamp, e.g. 2026-11-14T09:30:00.000Z */
  NowIso(): string;
}

export interface IdPort {
  NewId(): string;
}

export const systemClock: ClockPort = {
  Now: () => new Date(),
  NowIso: () => new Date().toISOString(),
};

export const uuidGenerator: IdPort = {
  NewId: () => randomUUID(),
};

/** Fixed clock for tests. */
export function CreateFixedClock(iso: string): ClockPort & { Advance(ms: number): void } {
  let current = new Date(iso).getTime();
  return {
    Now: () => new Date(current),
    NowIso: () => new Date(current).toISOString(),
    Advance: (ms: number) => {
      current += ms;
    },
  };
}
