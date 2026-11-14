import type { PrescriptionLineForDispense } from '../../../shared/contracts';

export type ItemCategory = 'medicine' | 'supply';
export type BatchStatus = 'ok' | 'near_expiry' | 'expired';
export type MovementType = 'in' | 'out' | 'adjust' | 'dispense';

/** The caller performing an operation (taken from the session by the routes). */
export interface Actor {
  userId: string;
  username: string;
  roleId: string;
  sourceIp: string | null;
}

export interface ItemRow {
  id: string;
  sku: string;
  name: string;
  category: ItemCategory;
  unit: string;
  reorderLevel: number;
  isControlled: number;
  isActive: number;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export interface ItemView {
  id: string;
  sku: string;
  name: string;
  category: ItemCategory;
  unit: string;
  reorderLevel: number;
  isActive: boolean;
  /** Units in batches that are not expired (expiry date after today). */
  availableQuantity: number;
  /** Units in all batches, expired included. */
  onHandQuantity: number;
  isLowStock: boolean;
}

export interface BatchRow {
  id: string;
  itemId: string;
  batchNumber: string;
  expiryDate: string;
  quantityOnHand: number;
  unitCostCents: number | null;
  receivedAt: string;
  createdBy: string;
}

export interface BatchView extends BatchRow {
  status: BatchStatus;
  daysToExpiry: number;
}

export interface MovementRow {
  id: string;
  itemId: string;
  batchId: string;
  movementType: MovementType;
  quantityDelta: number;
  reason: string | null;
  refType: string | null;
  refId: string | null;
  performedBy: string;
  occurredAt: string;
}

export interface DispensationRow {
  id: string;
  prescriptionLineId: string;
  batchId: string;
  stockMovementId: string;
  quantity: number;
  dispensedBy: string;
  dispensedAt: string;
}

export interface CatalogueEntry {
  itemId: string;
  sku: string;
  name: string;
  category: ItemCategory;
  unit: string;
  availableQuantity: number;
}

export interface LowStockAlert {
  itemId: string;
  sku: string;
  name: string;
  unit: string;
  reorderLevel: number;
  availableQuantity: number;
}

export interface ExpiryAlert {
  batchId: string;
  itemId: string;
  itemName: string;
  batchNumber: string;
  expiryDate: string;
  daysToExpiry: number;
  quantityOnHand: number;
}

export interface AlertsView {
  lowStock: LowStockAlert[];
  nearExpiry: ExpiryAlert[];
  expired: ExpiryAlert[];
  nearExpiryDays: number;
}

export interface DispenseResult {
  dispensations: DispensationRow[];
  totalQuantity: number;
  /** True when the Idempotency-Key matched an earlier request and nothing new was recorded. */
  replayed: boolean;
}

export interface WorklistLine extends PrescriptionLineForDispense {
  itemName: string | null;
  availableQuantity: number | null;
  remainingQuantity: number;
}

export interface WorklistView {
  /** False when the prescriptions module cannot list issued prescriptions (e.g. disabled or not built yet). */
  available: boolean;
  lines: WorklistLine[];
}

/**
 * Optional extension of PrescriptionReaderPort that RX may implement so the worklist can be listed.
 * The shared port only exposes a single-line lookup (see report: "Needs from others").
 */
export interface IssuedLinesSource {
  ListIssuedLinesForDispense(): PrescriptionLineForDispense[];
}
