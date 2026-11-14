import { createHash } from 'node:crypto';
import type { PaymentTerminalPort, TerminalRequest, TerminalResult } from '../types/ports';

const MAX_TOKEN_LENGTH = 40;
const APPROVE_PREFIX = 'SIM-APPROVE';
const DECLINE_PREFIX = 'SIM-DECLINE';
const SUFFIX_PATTERN = /^[A-Z0-9]+$/;

export const DEFAULT_APPROVE_TOKEN = APPROVE_PREFIX;

function HasPrefix(token: string, prefix: string): boolean {
  if (!token.startsWith(prefix)) return false;
  const rest = token.slice(prefix.length);
  return rest === '' || (rest.startsWith('-') && SUFFIX_PATTERN.test(rest.slice(1)));
}

/** A simulated test token: SIM-APPROVE or SIM-DECLINE, optionally followed by -LETTERS/DIGITS. Never card data. */
export function IsValidToken(token: string): boolean {
  return token.length <= MAX_TOKEN_LENGTH && (HasPrefix(token, APPROVE_PREFIX) || HasPrefix(token, DECLINE_PREFIX));
}

/**
 * SIMULATED terminal (G-34): no network, no real processing, no card data. The outcome depends only on the test
 * token chosen by the tester: `SIM-APPROVE[-x]` approves, `SIM-DECLINE[-x]` declines. Anything else declines.
 */
export class SimulatedCardTerminal implements PaymentTerminalPort {
  readonly isSimulated = true;

  Authorize(request: TerminalRequest): TerminalResult {
    const digest = createHash('sha256')
      .update(`${request.token}|${request.amountCents}|${request.attemptId}`)
      .digest('hex');
    const reference = `SIM-${digest.slice(0, 10).toUpperCase()}`;
    const approved = request.token.length <= MAX_TOKEN_LENGTH && HasPrefix(request.token, APPROVE_PREFIX);
    return approved
      ? { approved: true, reference, declineReason: null }
      : { approved: false, reference, declineReason: 'Declined by the simulated terminal' };
  }
}
