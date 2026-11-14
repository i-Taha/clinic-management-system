import type { Db } from '../../../shared/db';
import { GetPatientDisplayName, PatientExists } from '../../patients';
import { GetVisitSummaryForBilling } from '../../visits';
import { SimulatedCardTerminal } from '../service/simulated-card-terminal';
import type { BillingExternalPorts, SystemActorSource } from '../types/ports';

/**
 * Owner recorded on invoices that BIL drafts from the VisitCompleted event (which carries no user).
 * Workaround: the kernel offers no "system user" port, so this ONE query reads the Admin account id
 * (falling back to any active user). Recorded under "Needs from others" in the BIL report.
 */
export class DatabaseSystemActorSource implements SystemActorSource {
  constructor(private readonly db: Db) {}

  GetSystemUserId(): string | null {
    const row = this.db
      .prepare(
        `SELECT id FROM users WHERE is_active = 1
         ORDER BY CASE WHEN role_id = 'admin' OR username = 'admin' THEN 0 ELSE 1 END, created_at LIMIT 1`,
      )
      .get() as { id: string } | undefined;
    return row?.id ?? null;
  }
}

/** Real cross-module wiring: other modules are reached only through their public index.ts. */
export function CreateDefaultPorts(db: Db): BillingExternalPorts {
  return {
    visits: { GetVisitSummaryForBilling },
    patients: { PatientExists, GetPatientDisplayName },
    systemActor: new DatabaseSystemActorSource(db),
    terminal: new SimulatedCardTerminal(),
  };
}
