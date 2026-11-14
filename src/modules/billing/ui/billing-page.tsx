import { useState } from 'react';
import { Banner, Skeleton, Tabs, type TabDef } from '../../../shared/ui-kit';
import { GetPermissions } from './billing-api';
import { CataloguePanel } from './catalogue-panel';
import { InvoiceEditor } from './invoice-editor';
import { InvoicePrint } from './invoice-print';
import { InvoicesPanel } from './invoices-panel';
import { RefundsPanel } from './refunds-panel';
import { useLoad } from './use-load';

type View = { kind: 'list' } | { kind: 'edit'; id: string } | { kind: 'print'; id: string };

function BuildTabs(permissions: string[]): TabDef[] {
  const tabs: TabDef[] = [{ id: 'invoices', label: 'Invoices' }, { id: 'catalogue', label: 'Service catalogue' }];
  if (permissions.includes('refunds.approve')) tabs.push({ id: 'refunds', label: 'Refund requests' });
  return tabs;
}

/** Billing page: invoices (list, editor, print), service catalogue and refund requests, filtered by permission. */
export function BillingPage() {
  const permissions = useLoad(GetPermissions, 'permissions');
  const [tab, setTab] = useState('invoices');
  const [view, setView] = useState<View>({ kind: 'list' });

  if (permissions.error) return <Banner kind="error">{permissions.error}</Banner>;
  if (!permissions.data) return <Skeleton lines={4} />;
  const granted = permissions.data;
  const back = (): void => setView({ kind: 'list' });

  if (view.kind === 'print') return <InvoicePrint invoiceId={view.id} onBack={() => setView({ kind: 'edit', id: view.id })} />;
  if (view.kind === 'edit') {
    return <InvoiceEditor invoiceId={view.id} permissions={granted} onBack={back} onPrint={(id) => setView({ kind: 'print', id })} />;
  }

  return (
    <div className="bil-page">
      <h1>Billing</h1>
      <Tabs tabs={BuildTabs(granted)} activeId={tab} onChange={setTab}>
        {tab === 'invoices' ? <InvoicesPanel canCreate={granted.includes('invoices.create')} onOpen={(id) => setView({ kind: 'edit', id })} /> : null}
        {tab === 'catalogue' ? <CataloguePanel canManage={granted.includes('catalogue.manage')} /> : null}
        {tab === 'refunds' ? <RefundsPanel /> : null}
      </Tabs>
    </div>
  );
}
