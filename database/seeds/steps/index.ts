import type { SeedStep } from '../seed-types';

/**
 * Registry of seed steps. Each module agent adds its own step here (one file per module, e.g.
 * `auth-seed.ts` exporting `authSeedStep`). Example for the AUT module (created in Sprint 1):
 *   import { authSeedStep } from './auth-seed';  ...  export const SEED_STEPS = [authSeedStep, ...];
 * Seed data is synthetic only (G-01). Demo credentials come from docs/credentials.md.
 */
export const SEED_STEPS: SeedStep[] = [];
