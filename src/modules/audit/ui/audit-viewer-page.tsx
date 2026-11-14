import { useState } from 'react';
import { Badge, Banner, Button, DataTable, Skeleton, type DataColumn } from '../../../shared/ui-kit';
import type { AuditFilter, AuditRow } from './audit-api';
import { AuditFilters, DateRangeError, EMPTY_FORM, ToFilter, type FilterForm } from './audit-filters';
import { ExportDialog } from './export-dialog';
import { IntegrityPanel } from './integrity-panel';
import { useAuditRows } from './use-audit-rows';
import './audit.css';

const OUTCOME_KIND = { success: 'success', denied: 'warning', failure: 'danger' } as const;

const COLUMNS: DataColumn<AuditRow>[] = [
  { key: 'seq', header: '#', Cell: (row) => row.seq },
  { key: 'time', header: 'Time', Cell: (row) => new Date(row.occurredAt).toLocaleString() },
  { key: 'user', header: 'User', Cell: (row) => row.username ?? row.userId ?? '-' },
  { key: 'action', header: 'Action', Cell: (row) => row.action },
  {
    key: 'entity',
    header: 'Entity',
    Cell: (row) => (row.entityType ? `${row.entityType} ${row.entityId ?? ''}` : '-'),
  },
  {
    key: 'outcome',
    header: 'Outcome',
    Cell: (row) => <Badge kind={OUTCOME_KIND[row.outcome]}>{row.outcome}</Badge>,
  },
  { key: 'summary', header: 'Summary', Cell: (row) => row.summary ?? '' },
];

/** Audit viewer: filters, keyset-paged table (newest first), integrity panel and export dialog. */
export function AuditViewerPage() {
  const [form, setForm] = useState<FilterForm>(EMPTY_FORM);
  const [applied, setApplied] = useState<AuditFilter>({});
  const { rows, nextAfter, loading, error, load } = useAuditRows();
  const [exporting, setExporting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const apply = (): void => {
    if (DateRangeError(form)) return;
    const filter = ToFilter(form);
    setApplied(filter);
    void load(filter);
    setRefreshKey((key) => key + 1);
  };

  const reset = (): void => {
    setForm(EMPTY_FORM);
    setApplied({});
    void load({});
  };

  return (
    <div className="aud-page">
      <h1>Audit log</h1>
      <IntegrityPanel canVerify refreshKey={refreshKey} />
      <AuditFilters form={form} onChange={setForm} onApply={apply} onReset={reset} />
      <div className="aud-toolbar">
        <span role="status">{loading ? 'Loading...' : `Showing ${rows.length} entries`}</span>
        <Button variant="secondary" onClick={() => setExporting(true)}>
          Export CSV
        </Button>
      </div>
      {error ? <Banner kind="error">{error}</Banner> : null}
      {loading && rows.length === 0 ? (
        <Skeleton lines={5} />
      ) : (
        <DataTable
          caption="Audit entries, newest first"
          columns={COLUMNS}
          rows={rows}
          RowKey={(row) => String(row.seq)}
          emptyTitle="No audit entries match"
          emptyMessage="Change or reset the filters to see more entries."
        />
      )}
      {nextAfter !== null ? (
        <Button variant="secondary" disabled={loading} onClick={() => void load(applied, nextAfter)}>
          Load more
        </Button>
      ) : null}
      {exporting ? <ExportDialog filter={applied} onClose={() => setExporting(false)} /> : null}
    </div>
  );
}
