import { FormatNumber, NextCounterValue, type Db } from '../../../shared/db';
import { AppError } from '../../../shared/http';
import type { Actor, InvoiceDetail, InvoiceRecord, InvoiceSummary, InvoiceView, OutstandingInvoice } from '../types/billing-types';
import type {
  CreateInvoiceInput,
  LineInput,
  ListInvoicesQuery,
  UpdateInvoiceInput,
  VoidInvoiceInput,
} from '../validation/billing-schemas';
import { BuildAudit, CurrentTaxRateBp, MaxDiscountPercent, UnavailableError, type BillingDeps } from './billing-deps';
import { ComputeDraftTotals, ResolveLines } from './invoice-draft-builder';
import { ToDetail, ToSummary, ToView } from './invoice-presenter';

const SYSTEM_ACTOR = { username: 'system', roleId: 'system', sourceIp: null } as const;

interface NewDraft {
  patientId: string;
  visitId: string | null;
  createdBy: string;
  lines: LineInput[];
}

/** US-BIL-002, US-BIL-003: invoice drafts, discounts and tax, issue (freeze) and void. */
export class InvoiceService {
  constructor(private readonly deps: BillingDeps) {}

  CreateManual(actor: Actor, input: CreateInvoiceInput): InvoiceDetail {
    const draft = this.ResolveSubject(input);
    const record = this.InsertDraft(actor, { ...draft, createdBy: actor.userId, lines: input.lines });
    return this.Get(actor, record.id, false);
  }

  /**
   * VisitCompleted consumer: creates a DRAFT invoice shell (no lines) for the visit. Idempotent: a visit that already
   * has a non-void invoice is left alone. Returns the new invoice id, or null when nothing was created.
   */
  CreateShellForVisit(visitId: string, patientId: string): string | null {
    const { invoices, ports, ctx } = this.deps;
    if (invoices.FindActiveByVisit(visitId)) return null;
    const systemUserId = ports.systemActor.GetSystemUserId();
    if (!systemUserId) {
      ctx.logger.Warn('billing: no user available to own the draft invoice; skipped', { visitId });
      return null;
    }
    const actor: Actor = { userId: systemUserId, ...SYSTEM_ACTOR, permissions: [] };
    return this.InsertDraft(actor, { patientId, visitId, createdBy: systemUserId, lines: [] }, 'billing.invoice.autocreate').id;
  }

  Update(actor: Actor, id: string, input: UpdateInvoiceInput): InvoiceDetail {
    const { ctx, invoices } = this.deps;
    const current = this.RequireDraft(id);
    const lines = input.lines ? ResolveLines(this.deps, id, input.lines) : invoices.FindLines(id);
    const reason = input.discountReason === undefined ? current.discountReason : input.discountReason;
    const totals = ComputeDraftTotals(
      lines,
      { discountCents: input.discountCents ?? current.discountCents, discountReason: reason },
      current.taxRateBp,
      MaxDiscountPercent(ctx),
    );
    const fields = Object.keys(input).join(',');
    ctx.WithTransaction((db) => {
      if (input.lines) invoices.ReplaceLines(id, lines, db);
      invoices.UpdateDraftTotals(id, totals, ctx.clock.NowIso(), db);
      ctx.ports.audit.Record(BuildAudit(actor, 'billing.invoice.update', 'invoice', id, `fields: ${fields}`), db);
    });
    return this.Get(actor, id, false);
  }

  /** Issue freezes the invoice (BR-BIL-07): lines, discount and totals can no longer change. */
  Issue(actor: Actor, id: string): InvoiceDetail {
    const { ctx, invoices } = this.deps;
    const current = this.RequireDraft(id);
    if (invoices.FindLines(id).length === 0) {
      throw AppError.BusinessRule('INVOICE_EMPTY', 'Add at least one service before issuing the invoice');
    }
    ctx.WithTransaction((db) => {
      invoices.MarkIssued(id, ctx.clock.NowIso(), db);
      ctx.ports.audit.Record(
        BuildAudit(actor, 'billing.invoice.issue', 'invoice', id, `number ${current.invoiceNumber}`),
        db,
      );
    });
    ctx.Publish('InvoiceIssued', { invoiceId: id });
    return this.Get(actor, id, false);
  }

  /** Only an invoice without payments can be voided (API spec). Refund first if money was received. */
  Void(actor: Actor, id: string, input: VoidInvoiceInput): InvoiceDetail {
    const { ctx, invoices } = this.deps;
    const current = this.Require(id);
    if (current.status === 'void') throw AppError.Conflict('INVALID_STATE', 'The invoice is already void');
    if (current.paidCents > 0) {
      throw AppError.BusinessRule('INVOICE_HAS_PAYMENTS', 'An invoice with payments cannot be voided; refund the payments first');
    }
    ctx.WithTransaction((db) => {
      invoices.MarkVoid(id, input.reason, ctx.clock.NowIso(), db);
      ctx.ports.audit.Record(BuildAudit(actor, 'billing.invoice.void', 'invoice', id, 'invoice voided', 'success'), db);
    });
    ctx.Publish('InvoiceVoided', { invoiceId: id });
    return this.Get(actor, id, false);
  }

  Get(actor: Actor, id: string, audited = true): InvoiceDetail {
    const detail = ToDetail(this.deps, actor, this.Require(id));
    if (audited) {
      this.deps.ctx.ports.audit.Record(BuildAudit(actor, 'billing.invoice.read', 'invoice', id, 'invoice read'));
    }
    return detail;
  }

  List(actor: Actor, query: ListInvoicesQuery): { rows: InvoiceView[]; total: number } {
    const { rows, total } = this.deps.invoices.List({
      status: query.status,
      patientId: query.patientId,
      from: query.from ? `${query.from}T00:00:00.000Z` : undefined,
      to: query.to ? this.DayAfter(query.to) : undefined,
      outstanding: query.outstanding === 'true',
      page: query.page,
      pageSize: query.pageSize,
    });
    this.deps.ctx.ports.audit.Record(BuildAudit(actor, 'billing.invoice.list', 'invoice', null, `rows: ${rows.length}`));
    return { rows: rows.map((row) => ToView(this.deps, actor, row)), total };
  }

  GetSummary(invoiceId: string): InvoiceSummary | null {
    const invoice = this.deps.invoices.FindById(invoiceId);
    if (!invoice) return null;
    this.deps.ctx.ports.audit.Record({
      action: 'billing.invoice.summary',
      entityType: 'invoice',
      entityId: invoiceId,
      outcome: 'success',
      summary: 'read via public interface',
    });
    return ToSummary(invoice);
  }

  ListOutstanding(): OutstandingInvoice[] {
    return this.deps.invoices
      .ListOutstanding()
      .map((invoice) => ({ ...ToSummary(invoice), issuedAt: invoice.issuedAt }))
      .filter((invoice) => invoice.balanceCents > 0);
  }

  private InsertDraft(actor: Actor, draft: NewDraft, action = 'billing.invoice.create'): InvoiceRecord {
    const { ctx, invoices } = this.deps;
    const id = ctx.ids.NewId();
    const lines = ResolveLines(this.deps, id, draft.lines);
    const taxRateBp = CurrentTaxRateBp(ctx);
    const totals = ComputeDraftTotals(lines, { discountCents: 0, discountReason: null }, taxRateBp, MaxDiscountPercent(ctx));
    const now = ctx.clock.NowIso();
    const record = ctx.WithTransaction((db: Db) => {
      if (draft.visitId && invoices.FindActiveByVisit(draft.visitId, db)) {
        throw AppError.Conflict('DUPLICATE_INVOICE', 'This visit already has an invoice');
      }
      const created: InvoiceRecord = {
        id,
        invoiceNumber: FormatNumber('INV', NextCounterValue(db, 'invoice')),
        patientId: draft.patientId,
        visitId: draft.visitId,
        status: 'draft',
        ...totals,
        taxRateBp,
        paidCents: 0,
        refundedCents: 0,
        issuedAt: null,
        voidedAt: null,
        voidReason: null,
        createdBy: draft.createdBy,
        createdAt: now,
        updatedAt: now,
      };
      invoices.Insert(created, db);
      invoices.ReplaceLines(id, lines, db);
      ctx.ports.audit.Record(BuildAudit(actor, action, 'invoice', id, `number ${created.invoiceNumber}`), db);
      return created;
    });
    return record;
  }

  /** Either a completed visit (patient comes from VIS) or an existing patient. */
  private ResolveSubject(input: CreateInvoiceInput): { patientId: string; visitId: string | null } {
    const { visits, patients } = this.deps.ports;
    if (input.visitId) {
      const visit = this.CallPort('Visits', () => visits.GetVisitSummaryForBilling(input.visitId as string));
      if (!visit) throw AppError.NotFound('Visit not found');
      if (visit.status !== 'completed') {
        throw AppError.BusinessRule('BR-BIL-02', 'An invoice can only be created for a completed and signed visit');
      }
      return { patientId: visit.patientId, visitId: visit.visitId };
    }
    const patientId = input.patientId as string;
    if (!this.CallPort('Patients', () => patients.PatientExists(patientId))) throw AppError.NotFound('Patient not found');
    return { patientId, visitId: null };
  }

  private CallPort<T>(name: string, work: () => T): T {
    try {
      return work();
    } catch (error) {
      this.deps.ctx.logger.Warn('billing: dependency call failed', {
        dependency: name,
        error: error instanceof Error ? error.message : 'unknown',
      });
      throw UnavailableError(name);
    }
  }

  private Require(id: string): InvoiceRecord {
    const invoice = this.deps.invoices.FindById(id);
    if (!invoice) throw AppError.NotFound('Invoice not found');
    return invoice;
  }

  private RequireDraft(id: string): InvoiceRecord {
    const invoice = this.Require(id);
    if (invoice.status !== 'draft') {
      throw AppError.Conflict('INVOICE_NOT_EDITABLE', 'Only a draft invoice can be changed; an issued invoice can only be voided');
    }
    return invoice;
  }

  private DayAfter(date: string): string {
    return new Date(Date.parse(`${date}T00:00:00.000Z`) + 86_400_000).toISOString();
  }
}
