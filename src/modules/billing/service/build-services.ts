import type { ModuleContext } from '../../../shared/module-api';
import { InvoiceRepository } from '../repository/invoice-repository';
import { PaymentRepository } from '../repository/payment-repository';
import { RefundRepository } from '../repository/refund-repository';
import { ServiceRepository } from '../repository/service-repository';
import type { BillingExternalPorts } from '../types/ports';
import type { BillingDeps } from './billing-deps';
import { CatalogueService } from './catalogue-service';
import { IdempotencyStore } from './idempotency-store';
import { InvoiceService } from './invoice-service';
import { PaymentService } from './payment-service';
import { PrintService } from './print-service';
import { RefundService } from './refund-service';

export interface BillingServices {
  catalogue: CatalogueService;
  invoices: InvoiceService;
  payments: PaymentService;
  refunds: RefundService;
  print: PrintService;
}

/** Composition of repositories and services for one module instance. */
export function BuildServices(ctx: ModuleContext, ports: BillingExternalPorts): BillingServices {
  const deps: BillingDeps = {
    ctx,
    services: new ServiceRepository(ctx.db),
    invoices: new InvoiceRepository(ctx.db),
    payments: new PaymentRepository(ctx.db),
    refunds: new RefundRepository(ctx.db),
    ports,
  };
  return {
    catalogue: new CatalogueService(deps),
    invoices: new InvoiceService(deps),
    payments: new PaymentService(deps, new IdempotencyStore(ctx.clock)),
    refunds: new RefundService(deps),
    print: new PrintService(deps),
  };
}
