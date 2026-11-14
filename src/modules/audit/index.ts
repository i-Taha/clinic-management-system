import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import manifestJson from './module.manifest.json';
import { AuditRepository } from './repository/audit-repository';
import { RegisterReportQueries } from './reports/report-queries';
import { BuildAuditRouter } from './routes/audit-routes';
import { AuditExporter } from './service/audit-exporter';
import { AuditQueryService } from './service/audit-query-service';
import { AuditVerifier } from './service/audit-verifier';
import { AuditWriter } from './service/audit-writer';

export const manifest = manifestJson as ModuleManifest;

export { VerifyChain, HeadHash } from './service/audit-verifier';
export type { VerifyRange, VerifyResult, IntegrityStatus } from './types/audit-types';

/**
 * Audit & Compliance (AUD). Public interface of this module = this file only.
 * Provides the `audit` port (append-only, HMAC-SHA256 hash chain) and the viewer / verify / export API.
 * `VerifyChain(db, auditKey, range?)` and `HeadHash(db)` are exported for the restore flow (SET).
 */
export function CreateModule(ctx: ModuleContext): ClinicModule {
  RegisterReportQueries(ctx);
  const repository = new AuditRepository();
  const writer = new AuditWriter({
    db: ctx.db,
    repository,
    auditKey: ctx.crypto.keys.auditChainKey,
    clock: ctx.clock,
    ids: ctx.ids,
  });
  const audit = { Record: writer.Record.bind(writer) };
  const shared = { db: ctx.db, repository, audit, WithTransaction: ctx.WithTransaction };
  const verifier = new AuditVerifier({
    db: ctx.db,
    auditKey: ctx.crypto.keys.auditChainKey,
    audit,
    WithTransaction: ctx.WithTransaction,
    OnIntegrityFailed: (firstBadSeq) => {
      ctx.logger.Error('audit chain integrity check failed', { firstBadSeq });
      ctx.Publish('AuditIntegrityFailed', { firstBadSeq });
    },
  });
  const router = BuildAuditRouter(ctx, {
    query: new AuditQueryService(shared),
    verifier,
    exporter: new AuditExporter(shared),
  });
  return { code: 'AUD', manifest, router, provides: { audit } };
}
