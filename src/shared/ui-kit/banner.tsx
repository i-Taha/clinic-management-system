import type { ReactNode } from 'react';

export type BannerKind = 'info' | 'warning' | 'error' | 'success';

export interface BannerProps {
  kind?: BannerKind;
  title?: string;
  children: ReactNode;
}

export function Banner({ kind = 'info', title, children }: BannerProps) {
  return (
    <div className={`cms-banner cms-banner--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <div>
        {title ? <div className="cms-banner__title">{title}</div> : null}
        <div>{children}</div>
      </div>
    </div>
  );
}
