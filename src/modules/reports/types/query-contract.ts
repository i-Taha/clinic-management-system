import { z } from 'zod';

/**
 * The read-only queries RPT consumes through `ctx.reports` (BR-RPT-03: RPT never reads foreign tables).
 * Each query has a Zod schema for its result; a missing query, a thrown error or a result that does not match
 * the schema makes the affected widget/report show "not available" instead of failing the whole page.
 * Dates are `YYYY-MM-DD`; money is integer cents; params are documented per query in `src/modules/reports/README.md`.
 */
export const QUERY = {
  patientsRegisteredByDay: 'patients.registeredByDay',
  patientsTotals: 'patients.totals',
  appointmentsCountByDay: 'appointments.countByDay',
  appointmentsCountByStatus: 'appointments.countByStatus',
  visitsSummary: 'visits.summary',
  inventoryStockStatus: 'inventory.stockStatus',
  inventoryExpiringBatches: 'inventory.expiringBatches',
  staffDoctorNames: 'staff.doctorNames',
  prescriptionsIssuedByDay: 'prescriptions.issuedByDay',
  prescriptionsPendingDispense: 'prescriptions.pendingDispense',
  billingRevenueByDay: 'billing.revenueByDay',
  billingRevenueByService: 'billing.revenueByService',
  billingRevenueByDoctor: 'billing.revenueByDoctor',
  billingPaymentsByMethod: 'billing.paymentsByMethod',
  billingOutstandingInvoices: 'billing.outstandingInvoices',
  auditIntegritySummary: 'audit.integritySummary',
} as const;

const count = z.number().int().nonnegative();
const cents = z.number().int();

export const dayCountRows = z.array(z.object({ day: z.string(), count }));
export const patientTotals = z.object({ total: count, active: count });
export const appointmentDayRows = z.array(z.object({ day: z.string(), status: z.string(), count }));
export const appointmentStatusRows = z.array(z.object({ status: z.string(), count }));
export const visitSummary = z.object({ startedInRange: count, completedInRange: count, openNow: count });
export const stockStatusRows = z.array(
  z.object({
    itemId: z.string(),
    sku: z.string(),
    name: z.string(),
    category: z.string(),
    unit: z.string(),
    reorderLevel: count,
    availableQuantity: count,
    onHandQuantity: count,
    isLow: z.boolean(),
  }),
);
export const expiringBatchRows = z.array(
  z.object({
    itemId: z.string(),
    itemName: z.string(),
    batchNumber: z.string(),
    expiryDate: z.string(),
    daysToExpiry: z.number().int(),
    quantityOnHand: count,
  }),
);
export const doctorNameRows = z.array(
  z.object({ doctorId: z.string(), userId: z.string(), displayName: z.string() }),
);
export const pendingDispense = z.object({ count });
/** `key` = day (YYYY-MM-DD), service code/name or doctor id depending on the query; `label` optional display text. */
export const revenueRows = z.array(
  z.object({ key: z.string(), label: z.string().nullish(), grossCents: cents, refundsCents: cents }),
);
export const paymentMethodRows = z.array(z.object({ method: z.string(), count, amountCents: cents }));
export const outstandingInvoiceRows = z.array(
  z.object({ invoiceId: z.string(), invoiceNumber: z.string(), issuedAt: z.string(), balanceCents: cents }),
);
export const auditIntegritySummary = z.object({
  chainOk: z.boolean(),
  lastVerifiedAt: z.string().nullable(),
  openBreakGlassReviews: count,
});

export type DayCountRows = z.infer<typeof dayCountRows>;
export type AppointmentDayRows = z.infer<typeof appointmentDayRows>;
export type AppointmentStatusRows = z.infer<typeof appointmentStatusRows>;
export type StockStatusRows = z.infer<typeof stockStatusRows>;
export type ExpiringBatchRows = z.infer<typeof expiringBatchRows>;
export type DoctorNameRows = z.infer<typeof doctorNameRows>;
export type RevenueRows = z.infer<typeof revenueRows>;
export type PaymentMethodRows = z.infer<typeof paymentMethodRows>;
export type OutstandingInvoiceRows = z.infer<typeof outstandingInvoiceRows>;
