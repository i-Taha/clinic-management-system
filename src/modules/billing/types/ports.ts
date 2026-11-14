import type { ViewerContext } from '../../patients';

export type { ViewerContext };

/** What BIL needs from VIS (component-design: GetVisitSummaryForBilling). */
export interface VisitBillingSummary {
  visitId: string;
  patientId: string;
  /** staff_profiles.id of the treating doctor (VIS provides it; optional so test fakes may omit it). */
  doctorId?: string;
  status: 'open' | 'completed';
}

export interface VisitBillingSource {
  /** Null when the visit does not exist. Throws when VIS is unavailable. */
  GetVisitSummaryForBilling(visitId: string): VisitBillingSummary | null;
}

/** What BIL needs from PAT. */
export interface PatientDirectory {
  PatientExists(patientId: string): boolean;
  GetPatientDisplayName(patientId: string, viewer: ViewerContext): string | null;
}

/** Resolves the user recorded as creator of invoices that the system drafts from the VisitCompleted event. */
export interface SystemActorSource {
  GetSystemUserId(): string | null;
}

export interface TerminalRequest {
  amountCents: number;
  /** Test token chosen by the tester; never card data. */
  token: string;
  /** Unique per attempt; lets the adapter build a deterministic reference. */
  attemptId: string;
}

export interface TerminalResult {
  approved: boolean;
  reference: string;
  declineReason: string | null;
}

/** Payment terminal abstraction. The only implementation shipped is SIMULATED (no real processing, G-34). */
export interface PaymentTerminalPort {
  readonly isSimulated: boolean;
  Authorize(request: TerminalRequest): TerminalResult;
}

export interface BillingExternalPorts {
  visits: VisitBillingSource;
  patients: PatientDirectory;
  systemActor: SystemActorSource;
  terminal: PaymentTerminalPort;
}
