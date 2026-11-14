/**
 * Deterministic synthetic (fictional) data generator (G-01). Same seed => same data.
 * Phones use the reserved 555-01xx range, emails use example.com. NEVER feed real PHI here.
 */
export interface SyntheticConfig {
  seed: number;
  patientCount: number;
}

export const DEFAULT_SYNTHETIC_CONFIG: SyntheticConfig = { seed: 20261114, patientCount: 60 };

export interface SyntheticPerson {
  firstName: string;
  lastName: string;
  birthDate: string;
  sex: 'F' | 'M';
  phone: string;
  email: string;
}

const FIRST_NAMES_F = [
  'Amelia',
  'Priya',
  'Sofia',
  'Nora',
  'Layla',
  'Hannah',
  'Mei',
  'Grace',
  'Zara',
  'Elena',
];
const FIRST_NAMES_M = ['Liam', 'Arjun', 'Mateo', 'Noah', 'Omar', 'Ethan', 'Kenji', 'Isaac', 'Samir', 'Lucas'];
const LAST_NAMES = [
  'Anderson',
  'Bennett',
  'Carter',
  'Dawson',
  'Ellis',
  'Foster',
  'Gallagher',
  'Harlow',
  'Iverson',
  'Jensen',
  'Kingsley',
  'Lambert',
];

/** mulberry32: tiny seeded PRNG (not for security). */
function CreateRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SyntheticGenerator {
  Person(index: number): SyntheticPerson;
  Pick<T>(items: readonly T[]): T;
  Int(min: number, max: number): number;
}

export function CreateSyntheticGenerator(seed: number = DEFAULT_SYNTHETIC_CONFIG.seed): SyntheticGenerator {
  const random = CreateRandom(seed);
  const Int = (min: number, max: number): number => Math.floor(random() * (max - min + 1)) + min;
  const Pick = <T>(items: readonly T[]): T => items[Int(0, items.length - 1)] as T;

  return {
    Int,
    Pick,
    Person(index: number): SyntheticPerson {
      const sex = random() < 0.5 ? 'F' : 'M';
      const firstName = Pick(sex === 'F' ? FIRST_NAMES_F : FIRST_NAMES_M);
      const lastName = Pick(LAST_NAMES);
      const year = Int(1938, 2022);
      const month = String(Int(1, 12)).padStart(2, '0');
      const day = String(Int(1, 28)).padStart(2, '0');
      return {
        firstName,
        lastName,
        sex,
        birthDate: `${year}-${month}-${day}`,
        phone: `555-01${String(index % 100).padStart(2, '0')}`,
        email: `${firstName}.${lastName}${index}@example.com`.toLowerCase(),
      };
    },
  };
}
