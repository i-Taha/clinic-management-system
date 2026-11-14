import type { AppConfig } from '../../src/shared/config';
import type { ClockPort, IdPort } from '../../src/shared/contracts';
import type { BlindIndex, FieldCipher, PasswordHasher } from '../../src/shared/crypto';
import type { Db } from '../../src/shared/db';
import type { Logger } from '../../src/shared/logger';
import type { SyntheticConfig, SyntheticGenerator } from './synthetic-data';

/** Everything a seed step may use. Steps must be IDEMPOTENT (safe to run repeatedly). */
export interface SeedContext {
  config: AppConfig;
  db: Db;
  logger: Logger;
  clock: ClockPort;
  ids: IdPort;
  cipher: FieldCipher;
  blindIndex: BlindIndex;
  passwordHasher: PasswordHasher;
  synthetic: SyntheticGenerator;
  syntheticConfig: SyntheticConfig;
}

export interface SeedStep {
  /** Unique name, e.g. 'aut-roles-permissions-users'. */
  name: string;
  /** Lower runs first. Convention: AUT 10, SET 20, PAT 30, APT 40, VIS 50, INV 60, RX 70, BIL 80. */
  order: number;
  Run(ctx: SeedContext): Promise<void> | void;
}
