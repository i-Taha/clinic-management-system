import type { ClockPort } from '../../../shared/contracts';

const TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Remembers which payment an Idempotency-Key produced for 24 hours (API spec section 1), so a double submit returns
 * the first result instead of charging twice. Held in memory: the approved schema has no column for keys
 * (see BIL report, "Needs from others"). After a restart a repeated key is treated as new; the overpayment check
 * still prevents paying more than the balance.
 */
export class IdempotencyStore {
  private readonly entries = new Map<string, { paymentId: string; expiresAt: number }>();

  constructor(private readonly clock: ClockPort) {}

  Find(key: string): string | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= this.clock.Now().getTime()) {
      this.entries.delete(key);
      return null;
    }
    return entry.paymentId;
  }

  Remember(key: string, paymentId: string): void {
    const now = this.clock.Now().getTime();
    for (const [existing, entry] of this.entries) {
      if (entry.expiresAt <= now) this.entries.delete(existing);
    }
    this.entries.set(key, { paymentId, expiresAt: now + TTL_MS });
  }
}
