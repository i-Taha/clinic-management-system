import { z } from 'zod';
import type { ModuleContext } from '../../../shared/module-api';
import type { ActorContext } from '../types/settings-types';
import { BuildAuditEvent } from './audit-events';
import type { SettingsService } from './settings-service';

/** Name of the read-only query PAT/VIS register in `ctx.reports` to feed the review (see README, "Needs from others"). */
export const RETENTION_SOURCE_QUERY = 'retention.lastEncounterByPatient';
const MAX_LISTED_IDS = 500;

const sourceRows = z.array(
  z.object({ patientId: z.string().min(1), lastEncounterAt: z.string().nullable() }),
);

export interface RetentionReview {
  retentionYears: number;
  /** Records whose last encounter is on or before this instant are past retention. */
  cutoff: string;
  sourceAvailable: boolean;
  patientsConsidered: number;
  pastRetentionCount: number;
  /** Patient IDs only (no PHI), capped at 500. */
  pastRetentionPatientIds: string[];
  truncated: boolean;
  /** Always false: the MVP never deletes anything automatically (BR-SET-04). */
  autoDeleteEnabled: false;
  note: string;
}

function CutoffFor(now: Date, years: number): Date {
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - years);
  return cutoff;
}

/** Retention review report (US-SET-006). It lists candidates for a MANUAL decision; it never deletes data. */
export class RetentionService {
  constructor(
    private readonly ctx: ModuleContext,
    private readonly settings: SettingsService,
  ) {}

  Review(actor: ActorContext): RetentionReview {
    const years = this.settings.GetSettingOr('retention.yearsAfterLastEncounter', 10);
    const cutoff = CutoffFor(this.ctx.clock.Now(), years);
    const rows = this.LoadSource();
    const past = (rows ?? [])
      .filter(
        (row) => row.lastEncounterAt !== null && new Date(row.lastEncounterAt).getTime() <= cutoff.getTime(),
      )
      .map((row) => row.patientId);
    const review: RetentionReview = {
      retentionYears: years,
      cutoff: cutoff.toISOString(),
      sourceAvailable: rows !== null,
      patientsConsidered: rows?.length ?? 0,
      pastRetentionCount: past.length,
      pastRetentionPatientIds: past.slice(0, MAX_LISTED_IDS),
      truncated: past.length > MAX_LISTED_IDS,
      autoDeleteEnabled: false,
      note:
        rows === null
          ? `No data source is registered yet (query "${RETENTION_SOURCE_QUERY}"); nothing can be listed.`
          : 'Review only. No record is deleted automatically; any deletion is a manual, documented decision.',
    };
    this.ctx.ports.audit.Record(
      BuildAuditEvent(
        actor,
        'retention.review',
        'retention',
        null,
        `${past.length} patient(s) past ${years}-year retention`,
      ),
    );
    return review;
  }

  private LoadSource(): z.infer<typeof sourceRows> | null {
    const query = this.ctx.reports.Find(RETENTION_SOURCE_QUERY);
    if (!query) return null;
    const parsed = sourceRows.safeParse(query.Execute({}));
    return parsed.success ? parsed.data : null;
  }
}
