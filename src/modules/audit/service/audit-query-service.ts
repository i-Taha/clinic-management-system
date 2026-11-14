import type { AuditPort } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import type { AuditRepository } from '../repository/audit-repository';
import type {
  AuditActor,
  AuditFilter,
  AuditPage,
  AuditRow,
  IntegrityState,
  IntegrityStatus,
} from '../types/audit-types';
import { GENESIS_HASH } from './hash-chain';

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

/** Names of the filters in use: IDs and field names only, never values (BR-AUD-04). */
function ActiveFilterNames(filter: AuditFilter): string {
  return Object.keys(filter).sort().join(',') || 'none';
}

function ParseChecked(summary: string | null): number | null {
  const match = /checked=(\d+)/.exec(summary ?? '');
  return match?.[1] ? Number(match[1]) : null;
}

function ParseFirstBadSeq(summary: string | null): number | null {
  const match = /firstBadSeq=(\d+)/.exec(summary ?? '');
  return match?.[1] ? Number(match[1]) : null;
}

function StateOf(latest: AuditRow | undefined): IntegrityState {
  if (latest === undefined) return 'unknown';
  return latest.outcome === 'success' ? 'ok' : 'failed';
}

function VerificationFields(
  latest: AuditRow | undefined,
): Pick<IntegrityStatus, 'state' | 'lastVerifiedAt' | 'lastChecked' | 'firstBadSeq'> {
  const state = StateOf(latest);
  return {
    state,
    lastVerifiedAt: latest?.occurredAt ?? null,
    lastChecked: latest ? ParseChecked(latest.summary) : null,
    firstBadSeq: state === 'failed' ? ParseFirstBadSeq(latest?.summary ?? null) : null,
  };
}

export class AuditQueryService {
  constructor(
    private readonly deps: {
      db: Db;
      repository: AuditRepository;
      audit: AuditPort;
      WithTransaction: <T>(work: (db: Db) => T) => T;
    },
  ) {}

  /** Keyset page, newest first. Viewing is itself audited (AC-AUD-002-4). */
  List(
    filter: AuditFilter,
    limit: number | undefined,
    after: number | undefined,
    actor: AuditActor,
  ): AuditPage {
    const pageSize = Math.min(limit ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    const page = this.deps.WithTransaction((tx) => {
      const rows = this.deps.repository.FindPage(tx, filter, pageSize + 1, after);
      this.deps.audit.Record(
        {
          action: 'audit.read',
          entityType: 'audit_log',
          outcome: 'success',
          summary: `filters=${ActiveFilterNames(filter)} paged=${after === undefined ? 'first' : 'next'}`,
          ...actor,
        },
        tx,
      );
      return rows;
    });
    const items = page.slice(0, pageSize);
    const last = items[items.length - 1];
    return { items, nextAfter: page.length > pageSize && last ? last.seq : null };
  }

  /** Data for the persistent banner and status panel: derived from the last full verification row. */
  GetIntegrityStatus(): IntegrityStatus {
    const { db, repository } = this.deps;
    const head = repository.GetHead(db);
    return {
      ...VerificationFields(repository.FindLatestVerification(db)),
      headSeq: head?.seq ?? null,
      headHash: head?.rowHash ?? GENESIS_HASH,
      totalEntries: repository.Count(db),
    };
  }
}
