export type PrescriptionStatus = 'draft' | 'issued' | 'partially_dispensed' | 'dispensed' | 'cancelled';
export type LabPriority = 'routine' | 'urgent';
export type LabOrderStatus = 'ordered' | 'resulted' | 'cancelled';
export type AbnormalFlag = 'normal' | 'low' | 'high' | 'critical' | 'unknown';

/** The caller, built from the session in routes. */
export interface Actor {
  userId: string;
  username: string;
  roleId: string;
  sourceIp: string | null;
  permissions: readonly string[];
  /** Active break-glass grant of the session, copied into audit rows of reads (G-15). */
  breakGlassId: string | null;
}

export interface LineInput {
  itemId?: string | undefined;
  drugName: string;
  strength?: string | undefined;
  dose: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  instructions?: string | undefined;
}

export interface PrescriptionLineDto {
  id: string;
  lineNo: number;
  itemId: string | null;
  drugName: string;
  strength: string | null;
  dose: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  dispensedQuantity: number;
  instructions: string | null;
}

export interface PrescriptionDto {
  id: string;
  visitId: string;
  patientId: string;
  doctorId: string;
  status: PrescriptionStatus;
  issuedAt: string | null;
  /** Clinical free text; hidden from roles without rx.write (minimum necessary). */
  notes: string | null;
  allergyOverrideReason: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  lines: PrescriptionLineDto[];
}

export interface PrescriptionSummaryDto {
  id: string;
  visitId: string;
  patientId: string;
  status: PrescriptionStatus;
  issuedAt: string | null;
  createdAt: string;
  lineCount: number;
}

export interface PrescriptionRow {
  id: string;
  visitId: string;
  patientId: string;
  doctorId: string;
  status: PrescriptionStatus;
  issuedAt: string | null;
  notesEnc: string | null;
  overrideReasonEnc: string | null;
  cancelReason: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface LineRow {
  id: string;
  prescriptionId: string;
  lineNo: number;
  itemId: string | null;
  drugName: string;
  strength: string | null;
  dose: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  dispensedQuantity: number;
  instructionsEnc: string | null;
}

export type WarningType = 'allergy' | 'duplicate_therapy';

/** Advisory only (G-09). Never blocks by itself; the doctor decides and records a reason to continue. */
export interface RxWarning {
  type: WarningType;
  /** Zero-based index of the line in the submitted request. */
  lineIndex: number;
  drugName: string;
  message: string;
  matchedAllergen?: string;
  reaction?: string | null;
  severity?: string;
  existingPrescriptionId?: string | null;
}

export interface WarningCheckResult {
  warnings: RxWarning[];
  /** 'unknown' means no allergy statement is recorded: the check had nothing to compare against. */
  allergyStatus: 'recorded' | 'none_known' | 'unknown';
}

export interface PrintablePrescription {
  clinic: { name: string; phone: string | null; address: string | null };
  prescriptionId: string;
  status: PrescriptionStatus;
  date: string;
  patientName: string | null;
  doctorName: string | null;
  lines: PrescriptionLineDto[];
  notice: string;
}

export interface LabHistoryEntry {
  value: string;
  unit: string | null;
  referenceRange: string | null;
  abnormalFlag: AbnormalFlag;
  comment: string | null;
  enteredBy: string;
  enteredAt: string;
}

export interface LabResultDto {
  id: string;
  value: string;
  unit: string | null;
  referenceRange: string | null;
  abnormalFlag: AbnormalFlag;
  comment: string | null;
  enteredBy: string;
  enteredAt: string;
  /** Earlier values replaced by corrections, oldest first. */
  history: LabHistoryEntry[];
}

export interface LabOrderDto {
  id: string;
  visitId: string;
  patientId: string;
  testName: string;
  priority: LabPriority;
  status: LabOrderStatus;
  notes: string | null;
  orderedBy: string;
  orderedAt: string;
  result: LabResultDto | null;
}

export interface LabOrderRow {
  id: string;
  visitId: string;
  patientId: string;
  testName: string;
  priority: LabPriority;
  status: LabOrderStatus;
  notesEnc: string | null;
  orderedBy: string;
  orderedAt: string;
}

export interface LabResultRow {
  id: string;
  labOrderId: string;
  resultEnc: string;
  unit: string | null;
  referenceRange: string | null;
  abnormalFlag: AbnormalFlag;
  commentEnc: string | null;
  enteredBy: string;
  enteredAt: string;
}
