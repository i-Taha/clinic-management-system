import type { ReactNode } from 'react';

export interface PrintLayoutProps {
  title: string;
  clinicName?: string;
  footerNote?: string;
  children: ReactNode;
}

/** Printable page frame for prescriptions, invoices and receipts. Screen-only controls use `.cms-no-print`. */
export function PrintLayout({
  title,
  clinicName = 'Clinic Management System',
  footerNote,
  children,
}: PrintLayoutProps) {
  return (
    <article className="cms-print">
      <header className="cms-print__header">
        <strong>{clinicName}</strong>
        <h1>{title}</h1>
      </header>
      {children}
      {footerNote ? <footer className="cms-print__footer">{footerNote}</footer> : null}
    </article>
  );
}
