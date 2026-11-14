import type { SeedStep } from '../seed-types';
import { autSeedStep } from './aut-seed';
import { setSeedStep } from './set-seed';
import { patSeedStep } from './pat-seed';
import { aptSeedStep } from './apt-seed';
import { visSeedStep } from './vis-seed';
import { invSeedStep } from './inv-seed';
import { rxSeedStep } from './rx-seed';
import { bilSeedStep } from './bil-seed';

/**
 * Registry of seed steps (one file per module; each module agent fills ONLY its own file).
 * Seed data is synthetic only (G-01). Demo credentials come from docs/credentials.md.
 */
export const SEED_STEPS: SeedStep[] = [
  autSeedStep,
  setSeedStep,
  patSeedStep,
  aptSeedStep,
  visSeedStep,
  invSeedStep,
  rxSeedStep,
  bilSeedStep,
];
