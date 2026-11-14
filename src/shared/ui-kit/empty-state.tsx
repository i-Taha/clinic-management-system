import type { ReactNode } from 'react';

export interface EmptyStateProps {
  title: string;
  message?: string;
  action?: ReactNode;
}

export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className="cms-empty">
      <div className="cms-empty__title">{title}</div>
      {message ? <p>{message}</p> : null}
      {action}
    </div>
  );
}
