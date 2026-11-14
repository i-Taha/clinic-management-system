export type InvoiceStatus = 'draft' | 'issued' | 'partially_paid' | 'paid' | 'void';
export type PaymentMethod = 'cash' | 'card_simulated';
export type RefundStatus = 'requested' | 'approved' | 'rejected';

/** The signed-in caller, taken from the session by the routes. */
export interface Actor {
  userId: string;
  username: string;
  roleId: string;
  sourceIp: string | null;
  permissions: readonly string[];
}

export interface ServiceRecord {
  id: string;
  code: string;
  name: string;
  priceCents: number;
  taxApplicable: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  patientId: string;
  visitId: string | null;
  status: InvoiceStatus;
  subtotalCents: number;
  discountCents: number;
  discountReason: string | null;
  taxRateBp: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  refundedCents: number;
  issuedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineRecord {
  id: string;
  invoiceId: string;
  serviceId: string | null;
  description: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  taxApplicable: boolean;
}

export interface PaymentRecord {
  id: string;
  invoiceId: string;
  method: PaymentMethod;
  amountCents: number;
  reference: string | null;
  isSimulated: boolean;
  receivedBy: string;
  receivedAt: string;
}

export interface RefundRecord {
  id: string;
  paymentId: string;
  invoiceId: string;
  amountCents: number;
  reason: string;
  status: RefundStatus;
  requestedBy: string;
  requestedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
}

/** An invoice as the API returns it: money fields plus the derived balance. */
export interface InvoiceView extends InvoiceRecord {
  balanceCents: number;
  patientName: string | null;
}

export interface PaymentView extends PaymentRecord {
  receiptNumber: string;
  refundedCents: number;
}

export interface InvoiceDetail extends InvoiceView {
  lines: InvoiceLineRecord[];
  payments: PaymentView[];
}

/** Public interface payload (component-design M6). IDs and money only, no PHI. */
export interface InvoiceSummary {
  invoiceId: string;
  invoiceNumber: string;
  patientId: string;
  visitId: string | null;
  status: InvoiceStatus;
  totalCents: number;
  paidCents: number;
  refundedCents: number;
  balanceCents: number;
}

export interface OutstandingInvoice extends InvoiceSummary {
  issuedAt: string | null;
}

export interface PrintableInvoice {
  isDraft: boolean;
  isVoid: boolean;
  hasSimulatedPayments: boolean;
  clinic: { name: string; phone: string; address: string };
  invoice: InvoiceDetail;
  /** Wording used on printouts for simulated card payments (BR-BIL-09); null when there are none. */
  simulatedNotice: string | null;
}
