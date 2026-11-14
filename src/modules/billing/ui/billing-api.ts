import { api } from '../../../shared/ui-kit';

export type InvoiceStatus = 'draft' | 'issued' | 'partially_paid' | 'paid' | 'void';

export interface Service {
  id: string;
  code: string;
  name: string;
  priceCents: number;
  taxApplicable: boolean;
  isActive: boolean;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string | null;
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
  balanceCents: number;
  issuedAt: string | null;
  voidReason: string | null;
  createdAt: string;
}

export interface InvoiceLine {
  id: string;
  serviceId: string | null;
  description: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface Payment {
  id: string;
  method: 'cash' | 'card_simulated';
  amountCents: number;
  reference: string | null;
  isSimulated: boolean;
  receivedAt: string;
  receiptNumber: string;
  refundedCents: number;
}

export interface InvoiceDetail extends Invoice {
  lines: InvoiceLine[];
  payments: Payment[];
}

export interface Refund {
  id: string;
  paymentId: string;
  invoiceId: string;
  invoiceNumber: string | null;
  amountCents: number;
  reason: string;
  status: 'requested' | 'approved' | 'rejected';
  requestedAt: string;
  decisionNote: string | null;
}

export interface PrintData {
  isDraft: boolean;
  isVoid: boolean;
  hasSimulatedPayments: boolean;
  simulatedNotice: string | null;
  clinic: { name: string; phone: string; address: string };
  invoice: InvoiceDetail;
}

export interface InvoiceFilter {
  status: '' | InvoiceStatus;
  outstanding: boolean;
}

export interface LineInput {
  serviceId: string;
  quantity: number;
}

export interface PaymentInput {
  method: 'cash' | 'card_simulated';
  amountCents: number;
  reference?: string;
  cardToken?: string;
}

export const GetPermissions = async (): Promise<string[]> =>
  (await api.Get<{ permissions: string[] }>('/auth/me')).data.permissions;

export const ListServices = async (activeOnly: boolean): Promise<Service[]> =>
  (await api.Get<Service[]>(`/services?pageSize=200${activeOnly ? '&active=true' : ''}`)).data;

export const CreateService = async (input: { code: string; name: string; priceCents: number; taxApplicable: boolean }): Promise<Service> =>
  (await api.Post<Service>('/services', input)).data;

export const UpdateService = async (id: string, changes: Partial<Omit<Service, 'id' | 'code'>>): Promise<Service> =>
  (await api.Patch<Service>(`/services/${id}`, changes)).data;

export async function ListInvoices(filter: InvoiceFilter): Promise<Invoice[]> {
  const params = new URLSearchParams({ pageSize: '100' });
  if (filter.status) params.set('status', filter.status);
  if (filter.outstanding) params.set('outstanding', 'true');
  return (await api.Get<Invoice[]>(`/invoices?${params.toString()}`)).data;
}

export const GetInvoice = async (id: string): Promise<InvoiceDetail> => (await api.Get<InvoiceDetail>(`/invoices/${id}`)).data;

export const CreateInvoice = async (input: { visitId?: string; patientId?: string }): Promise<InvoiceDetail> =>
  (await api.Post<InvoiceDetail>('/invoices', input)).data;

export const UpdateInvoice = async (
  id: string,
  changes: { lines?: LineInput[]; discountCents?: number; discountReason?: string | null },
): Promise<InvoiceDetail> => (await api.Patch<InvoiceDetail>(`/invoices/${id}`, changes)).data;

export const IssueInvoice = async (id: string): Promise<InvoiceDetail> =>
  (await api.Post<InvoiceDetail>(`/invoices/${id}/issue`, {})).data;

export const VoidInvoice = async (id: string, reason: string): Promise<InvoiceDetail> =>
  (await api.Post<InvoiceDetail>(`/invoices/${id}/void`, { reason })).data;

export const RecordPayment = async (invoiceId: string, input: PaymentInput): Promise<{ payment: Payment; invoice: InvoiceDetail }> =>
  (await api.Post<{ payment: Payment; invoice: InvoiceDetail }>(`/invoices/${invoiceId}/payments`, input)).data;

export const RequestRefund = async (paymentId: string, input: { amountCents: number; reason: string }): Promise<Refund> =>
  (await api.Post<Refund>(`/payments/${paymentId}/refunds`, input)).data;

export const ListRefunds = async (status: string): Promise<Refund[]> =>
  (await api.Get<Refund[]>(`/refunds${status ? `?status=${status}` : ''}`)).data;

export const DecideRefund = async (id: string, decision: 'approve' | 'reject', note: string): Promise<Refund> =>
  (await api.Post<Refund>(`/refunds/${id}/${decision}`, note ? { note } : {})).data;

export const GetPrintData = async (id: string): Promise<PrintData> => (await api.Get<PrintData>(`/invoices/${id}/print`)).data;
