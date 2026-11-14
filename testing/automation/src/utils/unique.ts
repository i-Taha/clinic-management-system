import { DataProvider } from '../data/DataProvider';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/** Letters-only random suffix (patient names accept letters only), so parallel tests never collide. */
export function UniqueLetters(length: number = DataProvider.Instance().GetData().e2e.uniqueSuffixLength): string {
  let result = '';
  for (let index = 0; index < length; index += 1) {
    result += LETTERS.charAt(Math.floor(Math.random() * LETTERS.length));
  }
  return result;
}

let phoneCounter = 0;

/**
 * Unique-per-call phone: data.json prefix + 4 digits. The digits are a deterministic sequence per worker
 * (step 13 is coprime with 9000, shifted per worker) starting at 1000, so they never repeat inside a run and never hit
 * the fixed 01xx numbers of data.json. Random digits collided with existing patients (the app flags duplicate phones).
 */
export function UniquePhone(): string {
  const { phonePrefix, phoneDigits } = DataProvider.Instance().GetData().e2e;
  const worker = Number(process.env.TEST_WORKER_INDEX ?? '0');
  const span = 10 ** phoneDigits - 1000;
  const value = 1000 + ((worker * 997 + phoneCounter * 13) % span);
  phoneCounter += 1;
  return `${phonePrefix}${String(value).padStart(phoneDigits, '0')}`;
}

/** Appends a unique letters-only tag to a base value taken from data.json. */
export function WithTag(base: string, separator = ''): string {
  return `${base}${separator}${UniqueLetters()}`;
}

/** Alphanumeric unique id for SKUs, batch numbers, usernames. */
export function UniqueCode(base: string): string {
  return `${base}-${Date.now().toString(36)}${UniqueLetters(3)}`.toUpperCase();
}
