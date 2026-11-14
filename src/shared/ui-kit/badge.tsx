import type { ReactNode } from 'react';

export type BadgeKind = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'simulated';

export function Badge({ kind = 'neutral', children }: { kind?: BadgeKind; children: ReactNode }) {
  return <span className={`cms-badge${kind === 'neutral' ? '' : ` cms-badge--${kind}`}`}>{children}</span>;
}

/** Mandatory label for simulated functionality (G-34). */
export function SimulatedBadge() {
  return <Badge kind="simulated">SIMULATED</Badge>;
}
