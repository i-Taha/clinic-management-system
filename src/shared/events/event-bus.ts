import { GetLogger } from '../logger';
import type { ClinicEventMap, ClinicEventName } from './event-types';

export type EventHandler<K extends ClinicEventName> = (payload: ClinicEventMap[K]) => void | Promise<void>;

export interface PublishResult {
  delivered: number;
  failed: number;
}

const logger = GetLogger('events');

/**
 * In-process typed event bus. Publish AFTER the publisher's transaction has committed.
 * Subscribers run in try/catch: a failing subscriber is logged and counted, never rolls back or breaks the publisher.
 * Handlers must be idempotent (they may be re-triggered).
 */
export class EventBus {
  private readonly handlers = new Map<
    ClinicEventName,
    Array<{ owner: string; handler: EventHandler<ClinicEventName> }>
  >();
  private readonly failureCounts = new Map<string, number>();

  Subscribe<K extends ClinicEventName>(name: K, owner: string, handler: EventHandler<K>): () => void {
    const list = this.handlers.get(name) ?? [];
    const entry = { owner, handler: handler as EventHandler<ClinicEventName> };
    list.push(entry);
    this.handlers.set(name, list);
    return () => {
      const current = this.handlers.get(name) ?? [];
      this.handlers.set(
        name,
        current.filter((item) => item !== entry),
      );
    };
  }

  Publish<K extends ClinicEventName>(name: K, payload: ClinicEventMap[K]): PublishResult {
    const list = this.handlers.get(name) ?? [];
    let delivered = 0;
    let failed = 0;
    for (const { owner, handler } of list) {
      try {
        const outcome = handler(payload);
        if (outcome instanceof Promise) {
          outcome.catch((error: unknown) => this.RecordFailure(name, owner, error));
        }
        delivered += 1;
      } catch (error) {
        failed += 1;
        this.RecordFailure(name, owner, error);
      }
    }
    return { delivered, failed };
  }

  /** Number of failures per `<event>:<owner>` (for health/diagnostics). */
  GetFailureCounts(): Record<string, number> {
    return Object.fromEntries(this.failureCounts);
  }

  private RecordFailure(name: string, owner: string, error: unknown): void {
    const key = `${name}:${owner}`;
    this.failureCounts.set(key, (this.failureCounts.get(key) ?? 0) + 1);
    logger.Error('event subscriber failed', {
      event: name,
      owner,
      error: error instanceof Error ? error.message : 'unknown',
    });
  }
}
