import type { Db } from '../../../src/shared/db';
import { FormatNumber, NextCounterValue } from '../../../src/shared/db';
import type { SeedContext, SeedStep } from '../seed-types';

/**
 * Source note for every row below (G-12): SAMPLE services with PLACEHOLDER prices, invented only to exercise the
 * software. They are not a real price list, tariff or billing code set (no CPT/HCPCS codes). Replace them in the
 * catalogue screen before real use.
 */
export const BIL_SEED_SOURCE = 'synthetic sample, placeholder prices, not a real price list';

interface SampleService {
  code: string;
  name: string;
  priceCents: number;
  taxApplicable: boolean;
}

/** Three codes match testing/automation/testdata/data.json (services[]); the rest are SAMPLE-nnn. */
export const SAMPLE_SERVICES: readonly SampleService[] = [
  { code: 'CONS-GEN', name: 'SAMPLE General consultation', priceCents: 5000, taxApplicable: false },
  { code: 'LAB-GLU', name: 'SAMPLE Blood glucose test', priceCents: 1500, taxApplicable: true },
  { code: 'PROC-DRS', name: 'SAMPLE Wound dressing', priceCents: 2500, taxApplicable: true },
  { code: 'SAMPLE-004', name: 'SAMPLE Follow-up consultation', priceCents: 3000, taxApplicable: false },
  { code: 'SAMPLE-005', name: 'SAMPLE Vaccination administration', priceCents: 2000, taxApplicable: false },
  { code: 'SAMPLE-006', name: 'SAMPLE Urinalysis', priceCents: 1200, taxApplicable: true },
  { code: 'SAMPLE-007', name: 'SAMPLE Blood pressure check', priceCents: 800, taxApplicable: false },
  { code: 'SAMPLE-008', name: 'SAMPLE Minor procedure', priceCents: 7500, taxApplicable: true },
  { code: 'SAMPLE-009', name: 'SAMPLE Medical certificate', priceCents: 1000, taxApplicable: false },
  { code: 'SAMPLE-010', name: 'SAMPLE Dressing supplies pack', priceCents: 900, taxApplicable: true },
];

function SeedServices(ctx: SeedContext): number {
  const now = ctx.clock.NowIso();
  const exists = ctx.db.prepare('SELECT 1 FROM services WHERE code = ?');
  const insert = ctx.db.prepare(
    `INSERT INTO services (id, code, name, price_cents, tax_applicable, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
  );
  let created = 0;
  for (const service of SAMPLE_SERVICES) {
    if (exists.get(service.code)) continue;
    insert.run(ctx.ids.NewId(), service.code, service.name, service.priceCents, service.taxApplicable ? 1 : 0, now, now);
    created += 1;
  }
  return created;
}

function Table(db: Db, name: string): boolean {
  return db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name) !== undefined;
}

interface Candidate {
  visitId: string;
  patientId: string;
}

function FindUnbilledVisits(db: Db, limit: number): Candidate[] {
  return db
    .prepare(
      `SELECT v.id AS visitId, v.patient_id AS patientId FROM visits v
       WHERE v.status = 'completed' AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.visit_id = v.id)
       ORDER BY v.started_at, v.id LIMIT ?`,
    )
    .all(limit) as Candidate[];
}

function InsertInvoice(ctx: SeedContext, candidate: Candidate, createdBy: string, serviceCodes: string[], mode: 'draft' | 'partial'): void {
  const now = ctx.clock.NowIso();
  const lines = serviceCodes.map((code) => {
    const service = ctx.db.prepare('SELECT id, name, price_cents AS price, tax_applicable AS tax FROM services WHERE code = ?').get(code) as {
      id: string;
      name: string;
      price: number;
      tax: number;
    };
    return service;
  });
  const subtotal = lines.reduce((sum, line) => sum + line.price, 0);
  const invoiceId = ctx.ids.NewId();
  const issued = mode === 'partial';
  const paid = issued ? Math.floor(subtotal / 2) : 0;
  ctx.db
    .prepare(
      `INSERT INTO invoices (id, invoice_number, patient_id, visit_id, status, subtotal_cents, discount_cents, tax_rate_bp,
         tax_cents, total_cents, paid_cents, refunded_cents, issued_at, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, 0, ?, ?, ?, ?)`,
    )
    .run(
      invoiceId,
      FormatNumber('INV', NextCounterValue(ctx.db, 'invoice')),
      candidate.patientId,
      candidate.visitId,
      issued ? (paid > 0 ? 'partially_paid' : 'issued') : 'draft',
      subtotal,
      subtotal,
      paid,
      issued ? now : null,
      createdBy,
      now,
      now,
    );
  const insertLine = ctx.db.prepare(
    `INSERT INTO invoice_lines (id, invoice_id, service_id, description, quantity, unit_price_cents, line_total_cents, tax_applicable)
     VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
  );
  for (const line of lines) insertLine.run(ctx.ids.NewId(), invoiceId, line.id, line.name, line.price, line.price, line.tax);
  if (paid > 0) {
    ctx.db
      .prepare(
        `INSERT INTO payments (id, invoice_id, method, amount_cents, reference, is_simulated, received_by, received_at)
         VALUES (?, ?, 'cash', ?, NULL, 0, ?, ?)`,
      )
      .run(ctx.ids.NewId(), invoiceId, paid, createdBy, now);
  }
}

function SeedInvoices(ctx: SeedContext): string {
  if (!Table(ctx.db, 'visits') || !Table(ctx.db, 'users')) return 'skipped: visits or users table missing';
  if ((ctx.db.prepare('SELECT COUNT(*) AS n FROM invoices').get() as { n: number }).n > 0) return 'skipped: invoices exist';
  const owner = ctx.db
    .prepare("SELECT id FROM users WHERE is_active = 1 ORDER BY CASE WHEN username = 'billing1' THEN 0 ELSE 1 END, created_at LIMIT 1")
    .get() as { id: string } | undefined;
  const candidates = FindUnbilledVisits(ctx.db, 2);
  if (!owner || candidates.length === 0) {
    ctx.logger.Warn('bil-seed: no completed visits or users found; sample invoices skipped');
    return 'skipped: no completed visits';
  }
  const [first, second] = candidates;
  if (first) InsertInvoice(ctx, first, owner.id, ['CONS-GEN', 'LAB-GLU'], 'partial');
  if (second) InsertInvoice(ctx, second, owner.id, ['CONS-GEN'], 'draft');
  return `created ${candidates.length}`;
}

/** Seeds the SAMPLE service catalogue and, when completed visits exist, two sample invoices. Idempotent. */
export const bilSeedStep: SeedStep = {
  name: 'bil-seed',
  order: 80,
  Run(ctx) {
    const services = SeedServices(ctx);
    const invoices = ctx.db.transaction(() => SeedInvoices(ctx))();
    ctx.logger.Info('bil-seed done', { servicesCreated: services, invoices });
  },
};
