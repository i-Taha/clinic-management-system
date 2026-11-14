import type { AuditPort } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import { AppError } from '../../../shared/http';
import type { AuditRepository } from '../repository/audit-repository';
import type { AuditActor, AuditFilter } from '../types/audit-types';
import { CsvHeaderLine, CsvRowLine } from './csv';

export const MAX_EXPORT_ROWS = 100_000;
const CHUNK_SIZE = 1000;

export class AuditExporter {
  constructor(
    private readonly deps: {
      db: Db;
      repository: AuditRepository;
      audit: AuditPort;
      WithTransaction: <T>(work: (db: Db) => T) => T;
    },
  ) {}

  /**
   * Audits the export FIRST (same transaction as the row count, fail closed), then streams CSV chunks through
   * `Write`. Returns the number of rows exported.
   */
  Export(filter: AuditFilter, reason: string, actor: AuditActor, Write: (chunk: string) => void): number {
    const { db, repository } = this.deps;
    const total = this.deps.WithTransaction((tx) => {
      const count = repository.Count(tx, filter);
      if (count > MAX_EXPORT_ROWS) {
        throw AppError.BusinessRule(
          'AUD-EXPORT-LIMIT',
          `Export is limited to ${MAX_EXPORT_ROWS} rows; narrow the date range.`,
        );
      }
      this.deps.audit.Record(
        {
          action: 'audit.export',
          entityType: 'audit_log',
          outcome: 'success',
          summary: `rows=${count} filters=${Object.keys(filter).sort().join(',') || 'none'}`,
          reason,
          ...actor,
        },
        tx,
      );
      return count;
    });
    Write(CsvHeaderLine());
    let afterSeq = 0;
    let written = 0;
    while (written < total) {
      const rows = repository.FindFilteredChunkAscending(
        db,
        filter,
        afterSeq,
        Math.min(CHUNK_SIZE, total - written),
      );
      if (rows.length === 0) break;
      Write(rows.map(CsvRowLine).join(''));
      written += rows.length;
      afterSeq = rows[rows.length - 1]?.seq ?? afterSeq;
    }
    return written;
  }
}
