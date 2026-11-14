import type { AuditEventInput, PrescriptionLineForDispense, SettingValue } from '../shared/contracts';
import type { Db } from '../shared/db';
import { GetLogger } from '../shared/logger';
import type { ClinicPorts, ProvidedPorts } from '../shared/module-api';

const logger = GetLogger('ports');

/** Default audit sink until the AUD module registers the real one: keeps events in memory and logs the action only. */
export class InMemoryAuditFallback {
  readonly events: AuditEventInput[] = [];
  Record(event: AuditEventInput): void {
    this.events.push(event);
    logger.Warn('audit fallback in use (AUD module not providing audit port)', { action: event.action });
  }
}

function CreateDefaults(): ClinicPorts {
  const auditFallback = new InMemoryAuditFallback();
  return {
    audit: auditFallback,
    settings: {
      GetSetting: (): SettingValue => null,
      GetSettingOr: <T extends string | number | boolean>(_key: string, fallback: T): T => fallback,
      GetModuleState: () => 'enabled',
    },
    session: { ResolveSession: () => ({ kind: 'none' }) },
    prescriptionReader: {
      GetPrescriptionLineForDispense: (): PrescriptionLineForDispense | null => null,
      ListIssuedLinesForDispense: (): PrescriptionLineForDispense[] => [],
    },
    prescriptionDispenseCallback: {
      ApplyDispensedQuantity: (_lineId: string, _quantity: number, _db: Db) => undefined,
    },
  };
}

/**
 * Late-binding port registry (architecture 5). Modules call `ports.audit.Record(...)`; the call is forwarded to
 * whichever implementation is registered at call time, so load order never matters and a missing provider
 * degrades to a safe default instead of crashing.
 */
export class PortRegistry {
  private implementations: ClinicPorts = CreateDefaults();

  /** Forwarding proxies handed to modules via ModuleContext. */
  readonly ports: ClinicPorts = {
    audit: { Record: (event, db) => this.implementations.audit.Record(event, db) },
    settings: {
      GetSetting: (key) => this.implementations.settings.GetSetting(key),
      GetSettingOr: (key, fallback) => this.implementations.settings.GetSettingOr(key, fallback),
      GetModuleState: (code) => this.implementations.settings.GetModuleState(code),
    },
    session: { ResolveSession: (token, ip) => this.implementations.session.ResolveSession(token, ip) },
    prescriptionReader: {
      GetPrescriptionLineForDispense: (lineId) =>
        this.implementations.prescriptionReader.GetPrescriptionLineForDispense(lineId),
      ListIssuedLinesForDispense: () => this.implementations.prescriptionReader.ListIssuedLinesForDispense(),
    },
    prescriptionDispenseCallback: {
      ApplyDispensedQuantity: (lineId, quantity, db) =>
        this.implementations.prescriptionDispenseCallback.ApplyDispensedQuantity(lineId, quantity, db),
    },
  };

  Provide(provided: ProvidedPorts): void {
    this.implementations = { ...this.implementations, ...provided };
  }
}
