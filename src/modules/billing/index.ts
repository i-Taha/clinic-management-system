import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import { CreateDefaultPorts } from './adapters/default-adapters';
import { BuildSubscriptions } from './events/billing-subscriptions';
import manifestJson from './module.manifest.json';
import { RegisterReportQueries } from './reports/report-queries';
import { RegisterCatalogueRoutes } from './routes/catalogue-routes';
import { RegisterInvoiceRoutes } from './routes/invoice-routes';
import { RegisterPaymentRoutes } from './routes/payment-routes';
import { BuildServices } from './service/build-services';
import type { InvoiceSummary, OutstandingInvoice } from './types/billing-types';
import type { BillingExternalPorts } from './types/ports';

export const manifest = manifestJson as ModuleManifest;

export type { InvoiceSummary, OutstandingInvoice } from './types/billing-types';
export type { BillingExternalPorts, PaymentTerminalPort } from './types/ports';

/** Public interface of BIL (component-design M6). Other modules import only this file. */
export interface BillingPublicApi {
  GetInvoiceSummary(invoiceId: string): InvoiceSummary | null;
  ListOutstanding(): OutstandingInvoice[];
}

let activeApi: BillingPublicApi | null = null;

function RequireApi(): BillingPublicApi {
  if (!activeApi) throw new Error('Billing module is not initialised');
  return activeApi;
}

/** Money summary of one invoice (IDs and cents only), or null when unknown. */
export function GetInvoiceSummary(invoiceId: string): InvoiceSummary | null {
  return RequireApi().GetInvoiceSummary(invoiceId);
}

/** Issued or partially paid invoices with a balance above zero, oldest first. */
export function ListOutstanding(): OutstandingInvoice[] {
  return RequireApi().ListOutstanding();
}

/** `ports` lets tests replace the VIS, PAT and terminal adapters; production uses the real ones. */
export function CreateModule(
  ctx: ModuleContext,
  ports: BillingExternalPorts = CreateDefaultPorts(ctx.db),
): ClinicModule & { api: BillingPublicApi } {
  RegisterReportQueries(ctx, ports.visits);
  const services = BuildServices(ctx, ports);
  const router = ctx.http.CreateRouter();
  const routeDeps = { ctx, services };
  RegisterCatalogueRoutes(router, routeDeps);
  RegisterInvoiceRoutes(router, routeDeps);
  RegisterPaymentRoutes(router, routeDeps);

  const api: BillingPublicApi = {
    GetInvoiceSummary: (invoiceId) => services.invoices.GetSummary(invoiceId),
    ListOutstanding: () => services.invoices.ListOutstanding(),
  };
  activeApi = api;

  return {
    code: 'BIL',
    manifest,
    router,
    api,
    subscriptions: BuildSubscriptions(ctx, services.invoices),
    Shutdown: () => {
      if (Object.is(activeApi, api)) activeApi = null;
    },
  };
}
