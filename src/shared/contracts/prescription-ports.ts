import type { Db } from '../db';

export interface PrescriptionLineForDispense {
  lineId: string;
  prescriptionId: string;
  patientId: string;
  itemId: string | null;
  drugName: string;
  quantity: number;
  dispensedQuantity: number;
  prescriptionStatus: 'draft' | 'issued' | 'partially_dispensed' | 'dispensed' | 'cancelled';
}

/** Implemented by RX, consumed by INV (port-only to avoid an RX<->INV import cycle). */
export interface PrescriptionReaderPort {
  GetPrescriptionLineForDispense(lineId: string): PrescriptionLineForDispense | null;
  /** Issued / partially dispensed lines awaiting dispensing (pharmacist worklist). */
  ListIssuedLinesForDispense(): PrescriptionLineForDispense[];
}

/** Implemented by RX, called by INV after recording a dispensation (same transaction). */
export interface PrescriptionDispenseCallbackPort {
  ApplyDispensedQuantity(lineId: string, quantity: number, db: Db): void;
}
