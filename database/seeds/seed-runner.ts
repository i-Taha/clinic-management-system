import { systemClock, uuidGenerator } from '../../src/shared/contracts';
import { LoadConfig, MIN_PRODUCTION_PBKDF2_ITERATIONS } from '../../src/shared/config';
import { BlindIndex, FieldCipher, LoadKeys, PasswordHasher } from '../../src/shared/crypto';
import { OpenDatabase, RunMigrations, TableHasRows } from '../../src/shared/db';
import { ConfigureLogging, GetLogger } from '../../src/shared/logger';
import { ResolveAppRoot } from '../../src/app/app-root';
import { SEED_STEPS } from './steps';
import { CreateSyntheticGenerator, DEFAULT_SYNTHETIC_CONFIG } from './synthetic-data';
import type { SeedContext, SeedStep } from './seed-types';

/** Runs seed steps in order. Exported for tests (`RunSeedSteps`). */
export async function RunSeedSteps(steps: SeedStep[], ctx: SeedContext): Promise<string[]> {
  const executed: string[] = [];
  for (const step of [...steps].sort((a, b) => a.order - b.order)) {
    ctx.logger.Info('seeding', { step: step.name });
    await step.Run(ctx);
    executed.push(step.name);
  }
  return executed;
}

/** `npm run seed`: migrates (if needed) and inserts synthetic demo data through the registered seed steps. */
async function Main(): Promise<void> {
  const config = LoadConfig({ appRoot: ResolveAppRoot() });
  ConfigureLogging({ level: 'info', toConsole: true });
  const db = OpenDatabase(config.dbPath);
  const report = RunMigrations(db, config.migrationsDir);
  if (!report.coreOk) throw new Error(`migrations failed: ${report.failedModules.join(', ')}`);

  const keys = LoadKeys(config.keysDir, {
    createIfMissing: !(TableHasRows(db, 'patients') || TableHasRows(db, 'audit_log')),
  });
  const syntheticConfig = {
    ...DEFAULT_SYNTHETIC_CONFIG,
    patientCount: Number(process.env.SEED_PATIENTS ?? DEFAULT_SYNTHETIC_CONFIG.patientCount),
  };
  const ctx: SeedContext = {
    config,
    db,
    logger: GetLogger('seed'),
    clock: systemClock,
    ids: uuidGenerator,
    cipher: new FieldCipher(keys.phiKey, keys.keyId),
    blindIndex: new BlindIndex(keys.blindIndexKey),
    passwordHasher: new PasswordHasher({
      iterations: config.pbkdf2Iterations,
      minIterations: MIN_PRODUCTION_PBKDF2_ITERATIONS,
      allowLowIterations: config.nodeEnv === 'test',
    }),
    synthetic: CreateSyntheticGenerator(syntheticConfig.seed),
    syntheticConfig,
  };
  const executed = await RunSeedSteps(SEED_STEPS, ctx);
  console.log(
    executed.length === 0
      ? 'No seed steps registered yet (modules add them as they are built).'
      : `Seeded: ${executed.join(', ')}`,
  );
  db.close();
}

if (process.argv[1] && /seed-runner\.(ts|js|cjs)$/.test(process.argv[1])) {
  Main().catch((error: unknown) => {
    console.error(`Seeding failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
