export interface CircuitBreakerOptions {
  /** Errors within `windowMs` that trip the breaker. */
  threshold: number;
  windowMs: number;
  /** After this cooldown the module is allowed to serve again (half-open). */
  cooldownMs: number;
}

export const DEFAULT_BREAKER: CircuitBreakerOptions = { threshold: 5, windowMs: 60_000, cooldownMs: 30_000 };

/** Per-module error-rate breaker: >= threshold errors in the window => open until cooldown elapses. */
export class CircuitBreaker {
  private errorTimes: number[] = [];
  private openedAt: number | null = null;

  constructor(private readonly options: CircuitBreakerOptions = DEFAULT_BREAKER) {}

  /** Records an error; returns true when this error tripped the breaker. */
  RecordError(now: number): boolean {
    this.errorTimes = this.errorTimes.filter((time) => now - time <= this.options.windowMs);
    this.errorTimes.push(now);
    if (this.openedAt === null && this.errorTimes.length >= this.options.threshold) {
      this.openedAt = now;
      return true;
    }
    return false;
  }

  /** True while open; closes itself (half-open) once the cooldown has elapsed. */
  IsOpen(now: number): boolean {
    if (this.openedAt === null) return false;
    if (now - this.openedAt >= this.options.cooldownMs) {
      this.openedAt = null;
      this.errorTimes = [];
      return false;
    }
    return true;
  }

  Reset(): void {
    this.openedAt = null;
    this.errorTimes = [];
  }
}
