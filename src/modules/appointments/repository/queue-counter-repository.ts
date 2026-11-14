import { NextCounterValue, type Db } from '../../../shared/db';

/** Daily queue numbers: one counter per local date, incremented inside the check-in transaction. */
export class QueueCounterRepository {
  CounterName(queueDate: string): string {
    return `queue-${queueDate}`;
  }

  Next(db: Db, queueDate: string): number {
    return NextCounterValue(db, this.CounterName(queueDate));
  }
}
