/**
 * Synthetic bulk-data generator for performance tests (G-01: synthetic data only, never real PHI).
 *
 * Uses the application's OWN repositories (encryption + blind indexes) and the real migrated schema, so the data
 * is indistinguishable from data created through the API. Run from the project root against a TEMP data dir:
 *
 *   $env:DATA_DIR = "<temp>"; npm run migrate; npm run seed
 *   $env:DATA_DIR = "<temp>"; npx tsx testing/performance/data/generate-bulk-data.ts
 *
 * Env: PERF_PATIENTS (10000), PERF_APPOINTMENTS (20000), PERF_VISITS (8000), PERF_INVOICES (6000), PERF_SLOTS (40000).
 * Outputs CSV feeders next to this file: users.csv, patients.csv, slots.csv, services.csv, report-ranges.csv, doctors.csv.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { systemClock, uuidGenerator } from '../../../src/shared/contracts';
import { LoadConfig } from '../../../src/shared/config';
import { BlindIndex, FieldCipher, LoadKeys, PasswordHasher } from '../../../src/shared/crypto';
import { FormatNumber, NextCounterValue, OpenDatabase } from '../../../src/shared/db';
import { ResolveAppRoot } from '../../../src/app/app-root';
import { CreateSyntheticGenerator } from '../../../database/seeds/synthetic-data';
import { PatientRepository } from '../../../src/modules/patients/repository/patient-repository';
import { AppointmentRepository } from '../../../src/modules/appointments/repository/appointment-repository';
import { VisitRepository } from '../../../src/modules/visits/repository/visit-repository';
import { PasswordHistoryRepository } from '../../../src/modules/auth/repository/password-history-repository';
import { StaffProfileRepository } from '../../../src/modules/auth/repository/staff-profile-repository';
import { UserRepository } from '../../../src/modules/auth/repository/user-repository';
import { AddMinutesIso, LocalDateTime, ToLocalDate } from '../../../src/modules/appointments/types/time-utils';

const HERE = dirname(fileURLToPath(import.meta.url));
const N = (name: string, fallback: number): number => Number(process.env[name] ?? fallback);
const PATIENTS = N('PERF_PATIENTS', 10000);
const APPOINTMENTS = N('PERF_APPOINTMENTS', 20000);
const VISITS = N('PERF_VISITS', 8000);
const INVOICES = N('PERF_INVOICES', 6000);
const SLOTS = N('PERF_SLOTS', 40000);
const DAY = 86_400_000;

function Csv(file: string, header: string[], rows: Array<Array<string | number>>): void {
  writeFileSync(join(HERE, file), [header.join(','), ...rows.map((r) => r.join(','))].join('\n') + '\n');
}

async function Main(): Promise<void> {
  const config = LoadConfig({ appRoot: ResolveAppRoot() });
  const db = OpenDatabase(config.dbPath);
  const keys = LoadKeys(config.keysDir, { createIfMissing: false });
  const cipher = new FieldCipher(keys.phiKey, keys.keyId);
  const blind = new BlindIndex(keys.blindIndexKey);
  const gen = CreateSyntheticGenerator(777);
  const patientsRepo = new PatientRepository(cipher, blind);
  const apptRepo = new AppointmentRepository(cipher);
  const visitsRepo = new VisitRepository(db, cipher);
  const now = systemClock.NowIso();
  const t0 = Date.now();

  const receptionist = db.prepare("SELECT id FROM users WHERE role_id = 'receptionist' LIMIT 1").get() as { id: string };
  const billing = db.prepare("SELECT id FROM users WHERE username = 'billing1'").get() as { id: string };
  const doctors = db
    .prepare('SELECT id AS staffId, user_id AS userId FROM staff_profiles WHERE is_doctor = 1 ORDER BY id')
    .all() as Array<{ staffId: string; userId: string }>;
  const services = db
    .prepare('SELECT id, code, name, price_cents AS price, tax_applicable AS tax FROM services WHERE is_active = 1')
    .all() as Array<{ id: string; code: string; name: string; price: number; tax: number }>;

  // 1. patients
  const patientRows: Array<{ id: string; first: string; last: string; mrn: string }> = [];
  db.transaction(() => {
    for (let index = 1000; patientRows.length < PATIENTS; index += 1) {
      const person = gen.Person(index);
      const fields = {
        firstName: person.firstName, lastName: person.lastName, birthDate: person.birthDate, sex: person.sex,
        phone: `202-${person.phone}`, email: person.email, address: null, city: null, state: null, postalCode: null,
        emergencyContactName: null, emergencyContactPhone: null, bloodGroup: null, notes: null,
      };
      if (patientsRepo.ExistsByIdentity(db, fields)) continue;
      const id = uuidGenerator.NewId();
      const mrn = FormatNumber('MRN', NextCounterValue(db, 'mrn'));
      patientsRepo.Insert(db, { id, mrn, fields, actorId: receptionist.id, now });
      patientRows.push({ id, first: person.firstName, last: person.lastName, mrn });
    }
  })();
  console.log(`patients inserted: ${patientRows.length} (${Date.now() - t0} ms)`);

  // 2. historic appointments (completed, past, 15 min grid, unique doctor+start)
  const pick = <T>(items: T[]): T => items[gen.Int(0, items.length - 1)] as T;
  const used = new Set<string>();
  let apptCount = 0;
  db.transaction(() => {
    while (apptCount < APPOINTMENTS) {
      const day = new Date(Date.now() - gen.Int(3, 400) * DAY);
      if (day.getDay() === 0 || day.getDay() === 6) continue;
      const hour = pick([9, 10, 11, 13, 14, 15, 16]);
      const clock = `${String(hour).padStart(2, '0')}:${pick(['00', '15', '30', '45'])}`;
      const startAt = LocalDateTime(ToLocalDate(day), clock).toISOString();
      const doctor = pick(doctors);
      const key = `${doctor.staffId}|${startAt}`;
      if (used.has(key)) continue;
      used.add(key);
      apptRepo.Insert(db, {
        id: uuidGenerator.NewId(), patientId: pick(patientRows).id, doctorId: doctor.staffId, startAt,
        endAt: AddMinutesIso(startAt, 15), type: 'scheduled', status: 'completed', reason: 'Synthetic perf history',
        queueDate: null, queueNumber: null, checkedInAt: null, rescheduledFromId: null, actorId: receptionist.id, now,
      });
      apptCount += 1;
    }
  })();
  console.log(`appointments inserted: ${apptCount} (${Date.now() - t0} ms)`);

  // 3. completed visits
  const visitIds: Array<{ id: string; patientId: string; at: string }> = [];
  db.transaction(() => {
    for (let i = 0; i < VISITS; i += 1) {
      const doctor = pick(doctors);
      const id = uuidGenerator.NewId();
      const started = new Date(Date.now() - gen.Int(2, 380) * DAY - gen.Int(0, 8 * 3600) * 1000);
      const startedAt = started.toISOString();
      const patientId = pick(patientRows).id;
      const text = 'SYNTHETIC perf text';
      visitsRepo.Insert({ id, appointmentId: null, patientId, doctorId: doctor.staffId, startedAt, actorId: doctor.userId });
      visitsRepo.UpdateContent(id, { chiefComplaint: text, history: text, examination: text, plan: text }, doctor.userId, startedAt);
      visitsRepo.Complete(id, doctor.userId, new Date(started.getTime() + 25 * 60_000).toISOString());
      visitIds.push({ id, patientId, at: startedAt });
    }
  })();
  console.log(`visits inserted: ${visitIds.length} (${Date.now() - t0} ms)`);

  // 4. invoices (issued / partially_paid / paid) with lines and payments
  const insertInvoice = db.prepare(
    `INSERT INTO invoices (id, invoice_number, patient_id, visit_id, status, subtotal_cents, discount_cents, tax_rate_bp,
       tax_cents, total_cents, paid_cents, refunded_cents, issued_at, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, 0, ?, ?, ?, ?)`,
  );
  const insertLine = db.prepare(
    `INSERT INTO invoice_lines (id, invoice_id, service_id, description, quantity, unit_price_cents, line_total_cents, tax_applicable)
     VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
  );
  const insertPayment = db.prepare(
    `INSERT INTO payments (id, invoice_id, method, amount_cents, reference, is_simulated, received_by, received_at)
     VALUES (?, ?, 'cash', ?, NULL, 0, ?, ?)`,
  );
  let invoiceCount = 0;
  db.transaction(() => {
    for (const visit of visitIds.slice(0, INVOICES)) {
      const lines = Array.from({ length: gen.Int(1, 3) }, () => pick(services));
      const total = lines.reduce((sum, l) => sum + l.price, 0);
      const roll = gen.Int(1, 10);
      const paid = roll <= 6 ? total : roll <= 8 ? Math.floor(total / 2) : 0;
      const status = paid === total ? 'paid' : paid > 0 ? 'partially_paid' : 'issued';
      const id = uuidGenerator.NewId();
      insertInvoice.run(id, FormatNumber('INV', NextCounterValue(db, 'invoice')), visit.patientId, visit.id, status, total, total, paid, visit.at, billing.id, visit.at, visit.at);
      for (const l of lines) insertLine.run(uuidGenerator.NewId(), id, l.id, l.name, l.price, l.price, l.tax);
      if (paid > 0) insertPayment.run(uuidGenerator.NewId(), id, paid, billing.id, visit.at);
      invoiceCount += 1;
    }
  })();
  console.log(`invoices inserted: ${invoiceCount} (${Date.now() - t0} ms)`);

  // 4b. per-virtual-user accounts: the app caps concurrent sessions at 3 per user (MAX_CONCURRENT_SESSIONS), so every
  // virtual user needs its own account. One shared password for all synthetic load users; same hash reused.
  const PERF_PASSWORD = 'PerfLoad@123456';
  const hasher = new PasswordHasher({ iterations: config.pbkdf2Iterations, minIterations: 600_000, allowLowIterations: config.nodeEnv === 'test' });
  const perfHash = await hasher.Hash(PERF_PASSWORD);
  const userRepo = new UserRepository(db);
  const staffRepo = new StaffProfileRepository(db);
  const historyRepo = new PasswordHistoryRepository(db);
  const PERF_GROUPS: Array<[string, string, number, string]> = [
    ['perflogin', 'receptionist', N('PERF_LOGIN_USERS', 100), 'users-login.csv'],
    ['perfsrch', 'receptionist', N('PERF_SRCH_USERS', 100), 'users-search.csv'],
    ['perfbook', 'receptionist', N('PERF_BOOK_USERS', 100), 'users-booking.csv'],
    ['perffd', 'receptionist', N('PERF_FD_USERS', 50), 'users-frontdesk.csv'],
    ['perfbil', 'billing_clerk', N('PERF_BIL_USERS', 100), 'users-billing.csv'],
    ['perfadm', 'admin', N('PERF_ADM_USERS', 60), 'users-admin-pool.csv'],
  ];
  db.transaction(() => {
    for (const [prefix, roleId, count, file] of PERF_GROUPS) {
      const rows: string[][] = [];
      for (let i = 1; i <= count; i += 1) {
        const username = `${prefix}${String(i).padStart(3, '0')}`;
        rows.push([username, PERF_PASSWORD]);
        if (userRepo.FindByUsername(username)) continue;
        const id = uuidGenerator.NewId();
        userRepo.Insert({ id, username, displayName: `Perf ${username}`, roleId, passwordHash: perfHash, mustChangePassword: 0, createdBy: null, now });
        staffRepo.Insert(uuidGenerator.NewId(), id, { isDoctor: false, specialty: null, licenseNumber: null, calendarColor: null }, now);
        historyRepo.Add(uuidGenerator.NewId(), id, perfHash, now);
      }
      Csv(file, ['username', 'password'], rows);
    }
  })();
  console.log(`perf users inserted (${Date.now() - t0} ms)`);

  // 5. CSV feeders
  const creds = readFileSync(join(HERE, '../../../docs/credentials.md'), 'utf8');
  const users = [...creds.matchAll(/^\|[^|]+\|\s*`([a-z0-9]+)`\s*\|\s*`([^`]+)`/gm)].map((m) => [m[1] as string, m[2] as string]);
  Csv('users.csv', ['username', 'password'], users);
  Csv('patients.csv', ['patientId', 'firstName', 'lastName', 'mrn'], patientRows.map((p) => [p.id, p.first, p.last, p.mrn]));
  Csv('services.csv', ['serviceId', 'code', 'priceCents'], services.map((s) => [s.id, s.code, s.price]));
  Csv('doctors.csv', ['doctorId'], doctors.map((d) => [d.staffId]));

  // future bookable slots (weekday 09-12 and 13-17, 15 min, from 3 days ahead), shuffled, one patient each
  const slotList: Array<{ doctor: string; date: string; startAt: string }> = [];
  for (let offset = 3; slotList.length < SLOTS && offset < 3000; offset += 1) {
    const day = new Date(Date.now() + offset * DAY);
    if (day.getDay() === 0 || day.getDay() === 6) continue;
    const date = ToLocalDate(day);
    for (const doctor of doctors) {
      for (const [h0, h1] of [[9, 12], [13, 17]] as const) {
        for (let minute = h0 * 60; minute + 15 <= h1 * 60; minute += 15) {
          const clock = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
          slotList.push({ doctor: doctor.staffId, date, startAt: LocalDateTime(date, clock).toISOString() });
        }
      }
    }
  }
  type Slot = (typeof slotList)[number];
  for (let i = slotList.length - 1; i > 0; i -= 1) {
    const j = gen.Int(0, i);
    const tmp = slotList[i] as Slot;
    slotList[i] = slotList[j] as Slot;
    slotList[j] = tmp;
  }
  Csv(
    'slots.csv',
    ['doctorId', 'date', 'startAt', 'patientId'],
    slotList.slice(0, SLOTS).map((s, i) => [s.doctor, s.date, s.startAt, (patientRows[i % patientRows.length] as { id: string }).id]),
  );

  const ranges: Array<[string, string]> = [];
  for (let i = 0; i < 40; i += 1) {
    const span = pick([7, 30, 90, 180]);
    const end = new Date(Date.now() - gen.Int(0, 300) * DAY);
    ranges.push([ToLocalDate(new Date(end.getTime() - span * DAY)), ToLocalDate(end)]);
  }
  Csv('report-ranges.csv', ['from', 'to'], ranges);

  const count = (t: string): number => (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
  const summary = {
    patients: count('patients'), appointments: count('appointments'), visits: count('visits'), invoices: count('invoices'),
    invoiceLines: count('invoice_lines'), payments: count('payments'), slotsCsvRows: Math.min(SLOTS, slotList.length),
    doctors: doctors.length, elapsedMs: Date.now() - t0,
  };
  writeFileSync(join(HERE, 'volume-summary.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary));
  db.close();
}

Main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
