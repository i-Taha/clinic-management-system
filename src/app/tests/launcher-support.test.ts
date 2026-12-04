import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AcquireInstanceLock, ReleaseInstanceLock } from '../instance-lock';
import { ReadRuntimeInfo, RemoveRuntimeInfo, WriteRuntimeInfo } from '../runtime-info';
import { WatchStopFlag } from '../stop-flag';
import { RunSeedSteps } from '../../../database/seeds/seed-runner';
import { CreateSyntheticGenerator } from '../../../database/seeds/synthetic-data';
import { CreateTestConfig } from './helpers/test-helpers';
import { GetLogger } from '../../shared/logger';
import { systemClock, uuidGenerator } from '../../shared/contracts';
import { OpenDatabase } from '../../shared/db';
import { BlindIndex, FieldCipher, PasswordHasher } from '../../shared/crypto';

const dirs: string[] = [];
function Temp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'cms-launch-'));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop() as string, { recursive: true, force: true });
});

describe('single-instance lock', () => {
  it('acquires, blocks a second live holder, and takes over a stale lock (TC-TS-023)', () => {
    const dir = Temp();
    expect(AcquireInstanceLock(dir, process.pid).acquired).toBe(true);
    // pretend another live process (parent) holds the lock
    writeFileSync(join(dir, 'app.lock'), JSON.stringify({ pid: process.ppid, startedAt: 'x' }));
    const blocked = AcquireInstanceLock(dir, process.pid);
    expect(blocked.acquired).toBe(false);
    expect(blocked.existing?.pid).toBe(process.ppid);
    // stale pid
    writeFileSync(join(dir, 'app.lock'), JSON.stringify({ pid: 99999999, startedAt: 'x' }));
    expect(AcquireInstanceLock(dir, process.pid).acquired).toBe(true);
    ReleaseInstanceLock(dir);
    expect(existsSync(join(dir, 'app.lock'))).toBe(false);
  });
});

describe('runtime info and stop flag', () => {
  it('writes, reads and removes runtime.json', () => {
    const dir = Temp();
    WriteRuntimeInfo(dir, {
      pid: 1,
      port: 4173,
      url: 'http://127.0.0.1:4173',
      startedAt: 'now',
      version: '0.1.0',
    });
    expect(ReadRuntimeInfo(dir)?.port).toBe(4173);
    RemoveRuntimeInfo(dir);
    expect(ReadRuntimeInfo(dir)).toBeNull();
  });

  it('stop.flag triggers a graceful shutdown callback once and is deleted (TC-TS-008)', async () => {
    const dir = Temp();
    let stops = 0;
    const cancel = WatchStopFlag(dir, () => void (stops += 1), 20);
    writeFileSync(join(dir, 'stop.flag'), '');
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 120));
    cancel();
    expect(stops).toBe(1);
    expect(existsSync(join(dir, 'stop.flag'))).toBe(false);
  });
});

describe('seed runner hook and synthetic data', () => {
  it('runs steps in order and the generator is deterministic and fictional (TC-TS-009, TC-TS-010)', async () => {
    const order: string[] = [];
    const db = OpenDatabase(':memory:');
    const keyBytes = Buffer.alloc(32, 5);
    const generator = CreateSyntheticGenerator(42);
    const ctx = {
      config: CreateTestConfig(),
      db,
      logger: GetLogger('seed-test'),
      clock: systemClock,
      ids: uuidGenerator,
      cipher: new FieldCipher(keyBytes),
      blindIndex: new BlindIndex(keyBytes),
      passwordHasher: new PasswordHasher({ iterations: 1000, minIterations: 1, allowLowIterations: true }),
      synthetic: generator,
      syntheticConfig: { seed: 42, patientCount: 3 },
    };
    const executed = await RunSeedSteps(
      [
        { name: 'second', order: 20, Run: () => void order.push('second') },
        { name: 'first', order: 10, Run: () => void order.push('first') },
      ],
      ctx,
    );
    expect(executed).toEqual(['first', 'second']);
    expect(order).toEqual(['first', 'second']);

    const a = CreateSyntheticGenerator(7).Person(3);
    const b = CreateSyntheticGenerator(7).Person(3);
    expect(a).toEqual(b);
    expect(a.phone).toMatch(/^555-01\d\d$/);
    expect(a.email.endsWith('@example.com')).toBe(true);
    // TC-TS-010: scan 200 generated people for SSN-shaped values and for phone numbers outside the reserved range.
    const generated = CreateSyntheticGenerator(99);
    const people = Array.from({ length: 200 }, (_unused, index) => generated.Person(index));
    expect(JSON.stringify(people)).not.toMatch(/\b\d{3}-\d{2}-\d{4}\b/);
    for (const person of people) expect(person.phone).toMatch(/^555-01\d\d$/);
    db.close();
  });
});
