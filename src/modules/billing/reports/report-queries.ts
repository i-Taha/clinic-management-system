import type { ReportQueryRegistry } from '../../../shared/contracts';
import type { Db } from '../../../shared/db';
import type { VisitBillingSource } from '../types/ports';
import { OutstandingInvoices } from './outstanding-invoices';
import { PaymentsByMethod } from './payments-by-method';
import { RevenueByDay } from './revenue-by-day';
import { RevenueByDoctor } from './revenue-by-doctor';
import { RevenueByService } from './revenue-by-service';

/** What the registration needs from the ModuleContext (a subset so it can be unit-tested without a full context). */
export interface ReportQueryContext {
  db: Db;
  reports: ReportQueryRegistry;
}

/**
 * Read-only report queries of BIL for RPT (architecture 4: RPT never reads foreign tables).
 * Money is integer cents; results hold amounts, keys and invoice numbers only (no patient data).
 */
export function RegisterReportQueries(ctx: ReportQueryContext, visits: VisitBillingSource): void {
  // Unit-test contexts of this module may be built without the registry.
  const registry: ReportQueryRegistry | undefined = ctx.reports;
  if (!registry) return;
  const { db } = ctx;
  const Add = (name: string, Execute: (params: Record<string, unknown>) => unknown): void =>
    registry.Register({ moduleCode: 'BIL', name, Execute });
  Add('billing.revenueByDay', (params) => RevenueByDay(db, params));
  Add('billing.revenueByService', (params) => RevenueByService(db, params));
  Add('billing.revenueByDoctor', (params) => RevenueByDoctor(db, visits, params));
  Add('billing.paymentsByMethod', (params) => PaymentsByMethod(db, params));
  Add('billing.outstandingInvoices', (params) => OutstandingInvoices(db, params));
}
