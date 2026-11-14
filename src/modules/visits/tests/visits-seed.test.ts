import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { visSeedStep } from '../../../../database/seeds/steps/vis-seed';
import type { SeedContext } from '../../../../database/seeds/seed-types';
import { FieldCipher, LoadKeys } from '../../../shared/crypto';
import { OpenDatabase, RunMigrations, type Db } from '../../../shared/db';
import { systemClock, uuidGenerator } from '../../../shared/contracts';
import { ICD10_SAMPLE } from '../data/icd10-sample';
import { ComputeNoteMac } from '../service/note-mac';

function Migrated(): Db {
  const db = OpenDatabase(':memory:');
  expect(RunMigrations(db, resolve(process.cwd(), 'database', 'migrations')).coreOk).toBe(true);
  return db;
}

function AddPeople(db: Db, patients: number, doctors: number): void {
  db.prepare("INSERT INTO roles (id, name, description) VALUES ('doctor', 'Doctor', 'sample')").run();
  for (let index = 1; index <= doctors; index += 1) {
    db.prepare(
      `INSERT INTO users (id, username, display_name, role_id, password_hash, password_changed_at, created_at, updated_at)
       VALUES (?, ?, 'Sample Doctor', 'doctor', 'x', 'now', 'now', 'now')`,
    ).run(`u-${index}`, `doctor${index}`);
    db.prepare("INSERT INTO staff_profiles (id, user_id, is_doctor, created_at, updated_at) VALUES (?, ?, 1, 'now', 'now')").run(`s-${index}`, `u-${index}`);
  }
  for (let index = 1; index <= patients; index += 1) {
    db.prepare(
      `INSERT INTO patients (id, mrn, first_name_enc, last_name_enc, birth_date_enc, sex, first_name_bidx, last_name_bidx,
                             last_name_prefix_bidx, birth_date_bidx, created_at, created_by, updated_at, updated_by)
       VALUES (?, ?, 'x', 'x', 'x', 'U', 'a', 'b', 'c', 'd', 'now', 'u-1', 'now', 'u-1')`,
    ).run(`p-${index}`, `MRN-${index}`);
  }
}

function Context(db: Db, warnings: string[]): { ctx: SeedContext; macKey: Buffer } {
  const keysDir = mkdtempSync(join(tmpdir(), 'vis-seed-keys-'));
  const keys = LoadKeys(keysDir, { createIfMissing: true, skipPermissionHardening: true });
  const ctx = {
    db,
    config: { keysDir },
    clock: systemClock,
    ids: uuidGenerator,
    cipher: new FieldCipher(keys.phiKey, keys.keyId),
    logger: { Debug: () => undefined, Info: () => undefined, Warn: (message: string) => void warnings.push(message), Error: () => undefined },
  } as unknown as SeedContext;
  return { ctx, macKey: keys.noteMacKey };
}

describe('VIS seed step (order 50)', () => {
  it('seeds the labelled ICD-10 sample and six completed synthetic visits with signed notes, idempotently', () => {
    const db = Migrated();
    AddPeople(db, 8, 2);
    const warnings: string[] = [];
    const { ctx, macKey } = Context(db, warnings);
    visSeedStep.Run(ctx);
    visSeedStep.Run(ctx);
    expect(visSeedStep.order).toBe(50);
    expect(db.prepare('SELECT COUNT(*) AS n FROM icd10_codes').get()).toEqual({ n: ICD10_SAMPLE.length });
    expect(db.prepare("SELECT COUNT(*) AS n FROM icd10_codes WHERE source NOT LIKE '%not an official%'").get()).toEqual({ n: 0 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM visits WHERE status = 'completed'").get()).toEqual({ n: 6 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM visit_vitals').get()).toEqual({ n: 6 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM diagnoses WHERE is_primary = 1').get()).toEqual({ n: 6 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM clinical_notes WHERE status = 'signed'").get()).toEqual({ n: 6 });
    const note = db.prepare('SELECT id, body_enc AS b, content_mac AS m FROM clinical_notes LIMIT 1').get() as { id: string; b: string; m: string };
    expect(note.b).not.toContain('SYNTHETIC');
    const body = ctx.cipher.Decrypt(note.b, `clinical_notes.body_enc.${note.id}`);
    expect(note.m).toBe(ComputeNoteMac(macKey, body));
    expect(warnings).toEqual([]);
  });

  it('seeds only the ICD-10 sample with a warning when no patients or doctors exist', () => {
    const db = Migrated();
    const warnings: string[] = [];
    visSeedStep.Run(Context(db, warnings).ctx);
    expect(db.prepare('SELECT COUNT(*) AS n FROM visits').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM icd10_codes').get()).toEqual({ n: ICD10_SAMPLE.length });
    expect(warnings[0]).toContain('skipped');
  });

  it('leaves notes as drafts with a warning when the note MAC key cannot be loaded', () => {
    const db = Migrated();
    AddPeople(db, 2, 1);
    const { ctx } = Context(db, []);
    const warnings: string[] = [];
    const broken = { ...ctx, config: { keysDir: join(tmpdir(), 'vis-seed-no-keys-here') }, logger: { ...ctx.logger, Warn: (message: string) => void warnings.push(message) } } as SeedContext;
    visSeedStep.Run(broken);
    expect(db.prepare("SELECT COUNT(*) AS n FROM clinical_notes WHERE status = 'draft'").get()).toEqual({ n: 2 });
    expect(warnings.some((message) => message.includes('MAC key'))).toBe(true);
  });
});
