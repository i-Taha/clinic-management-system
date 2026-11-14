import type { ModuleContext } from '../../../shared/module-api';
import type { EncryptionRepository, EncryptedColumnStats } from '../repository/encryption-repository';
import type { ActorContext } from '../types/settings-types';
import { BuildAuditEvent } from './audit-events';

export interface EncryptionColumnStatus {
  table: string;
  column: string;
  populated: number;
  encrypted: number;
  notEncrypted: number;
}

export interface EncryptionStatus {
  enabled: boolean;
  algorithm: 'AES-256-GCM';
  keyId: string;
  /** Key rotation is designed but not part of the MVP (security-design 7). */
  lastRotation: string | null;
  columnsEncrypted: number;
  columnsTotal: number;
  valuesNotEncrypted: number;
  /** True when every populated `_enc` value is an encryption envelope. */
  healthy: boolean;
  columns: EncryptionColumnStatus[];
  note: string;
}

const NOTE =
  'Field encryption is performed by each PHI module repository; this report only inspects stored values. ' +
  'It does not read, decrypt or return any patient data.';

function ToColumnStatus(stats: EncryptedColumnStats): EncryptionColumnStatus {
  return {
    table: stats.table,
    column: stats.column,
    populated: stats.populated,
    encrypted: stats.enveloped,
    notEncrypted: stats.populated - stats.enveloped,
  };
}

/** Encryption-at-rest status (US-SET-005). */
export class EncryptionStatusService {
  constructor(
    private readonly ctx: ModuleContext,
    private readonly repository: EncryptionRepository,
  ) {}

  GetStatus(actor: ActorContext): EncryptionStatus {
    const columns = this.repository.CollectColumnStats().map(ToColumnStatus);
    const valuesNotEncrypted = columns.reduce((sum, column) => sum + column.notEncrypted, 0);
    const status: EncryptionStatus = {
      enabled: true,
      algorithm: 'AES-256-GCM',
      keyId: this.ctx.crypto.keys.keyId,
      lastRotation: null,
      columnsEncrypted: columns.filter((column) => column.populated > 0 && column.notEncrypted === 0).length,
      columnsTotal: columns.length,
      valuesNotEncrypted,
      healthy: valuesNotEncrypted === 0,
      columns,
      note: NOTE,
    };
    this.ctx.ports.audit.Record(
      BuildAuditEvent(
        actor,
        'encryption.status.read',
        'encryption',
        null,
        `values not encrypted: ${valuesNotEncrypted}`,
      ),
    );
    return status;
  }
}
