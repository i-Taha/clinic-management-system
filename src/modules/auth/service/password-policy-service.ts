import { randomInt } from 'node:crypto';
import type { PasswordHasher } from '../../../shared/crypto';
import type { PasswordHistoryRepository } from '../repository/password-history-repository';

export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_HISTORY_DEPTH = 5;
const MIN_USERNAME_MATCH_LENGTH = 3;
const TEMP_PASSWORD_LENGTH = 16;
/** Unambiguous characters only (no 0/O, 1/l/I) so a temporary password can be read out or typed once. */
const TEMP_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export interface PasswordPolicyOptions {
  minLength: number;
  blocklist: ReadonlySet<string>;
  hasher: PasswordHasher;
  history: PasswordHistoryRepository;
}

export interface PasswordSubject {
  username: string;
  userId: string | null;
  /** The user's current hash (also rejected as "reuse" even if no history rows exist yet). */
  currentHash?: string | null;
}

/** Password policy (US-AUT-004, BR-AUT-03, NIST SP 800-63B direction: length + blocklist, no composition rules). */
export class PasswordPolicyService {
  constructor(private readonly options: PasswordPolicyOptions) {}

  /** Stateless checks: length, blocklist, username. Returns human-readable problems (empty = acceptable). */
  CheckStatic(password: string, username: string): string[] {
    const problems: string[] = [];
    const length = [...password].length;
    if (length < this.options.minLength) {
      problems.push(`Password must be at least ${this.options.minLength} characters long.`);
    }
    if (length > PASSWORD_MAX_LENGTH) {
      problems.push(`Password must be at most ${PASSWORD_MAX_LENGTH} characters long.`);
    }
    if (this.options.blocklist.has(password.toLowerCase())) {
      problems.push('This password is too common. Choose a less guessable password.');
    }
    const name = username.trim().toLowerCase();
    if (name.length >= MIN_USERNAME_MATCH_LENGTH && password.toLowerCase().includes(name)) {
      problems.push('Password must not contain your username.');
    }
    return problems;
  }

  /** Full check including reuse of the last 5 passwords (needs hashing, so it is async). */
  async Check(password: string, subject: PasswordSubject): Promise<string[]> {
    const problems = this.CheckStatic(password, subject.username);
    if (problems.length > 0 || !subject.userId) return problems;
    const hashes = this.options.history.Recent(subject.userId, PASSWORD_HISTORY_DEPTH);
    if (subject.currentHash && !hashes.includes(subject.currentHash)) hashes.unshift(subject.currentHash);
    for (const hash of hashes) {
      if ((await this.options.hasher.Verify(password, hash)).valid) {
        problems.push(`Password must differ from your last ${PASSWORD_HISTORY_DEPTH} passwords.`);
        break;
      }
    }
    return problems;
  }

  /** Random temporary password (CSPRNG) that satisfies the policy; shown once to the Admin. */
  GenerateTemporary(): string {
    let value = '';
    for (let index = 0; index < TEMP_PASSWORD_LENGTH; index += 1) {
      value += TEMP_ALPHABET.charAt(randomInt(TEMP_ALPHABET.length));
    }
    return value;
  }
}
