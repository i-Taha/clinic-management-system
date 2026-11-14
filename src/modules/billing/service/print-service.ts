import type { Actor, PrintableInvoice } from '../types/billing-types';
import { BuildAudit, type BillingDeps } from './billing-deps';
import { ToDetail } from './invoice-presenter';
import { AppError } from '../../../shared/http';

export const SIMULATED_NOTICE = 'SIMULATED card payment: no real card was charged and no card data is stored.';

function ReadText(deps: BillingDeps, key: string): string {
  try {
    const value = deps.ctx.ports.settings.GetSettingOr<string>(key, '');
    return typeof value === 'string' ? value : '';
  } catch {
    return '';
  }
}

/** US-BIL-007: data for the printable invoice and receipt. Printing is audited (G-14). */
export class PrintService {
  constructor(private readonly deps: BillingDeps) {}

  Build(actor: Actor, invoiceId: string): PrintableInvoice {
    const record = this.deps.invoices.FindById(invoiceId);
    if (!record) throw AppError.NotFound('Invoice not found');
    const invoice = ToDetail(this.deps, actor, record);
    this.deps.ctx.ports.audit.Record(BuildAudit(actor, 'billing.invoice.print', 'invoice', invoiceId, `status ${record.status}`));
    const hasSimulatedPayments = invoice.payments.some((payment) => payment.isSimulated);
    return {
      isDraft: record.status === 'draft',
      isVoid: record.status === 'void',
      hasSimulatedPayments,
      clinic: {
        name: ReadText(this.deps, 'clinic.name'),
        phone: ReadText(this.deps, 'clinic.phone'),
        address: ReadText(this.deps, 'clinic.address'),
      },
      invoice,
      simulatedNotice: hasSimulatedPayments ? SIMULATED_NOTICE : null,
    };
  }
}
