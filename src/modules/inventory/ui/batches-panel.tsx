import { useState } from 'react';
import { Badge, Banner, Button, DataTable, Skeleton, type DataColumn } from '../../../shared/ui-kit';
import { ListBatches, type Batch, type BatchStatus, type Item } from './inventory-api';
import { StockDialog, type StockDialogMode } from './stock-dialog';
import { useLoad } from './use-load';

interface BatchesPanelProps {
  item: Item;
  canManage: boolean;
  onBack: () => void;
}

function StatusBadge({ status }: { status: BatchStatus }) {
  if (status === 'expired') return <Badge kind="danger">Expired</Badge>;
  if (status === 'near_expiry') return <Badge kind="warning">Near expiry</Badge>;
  return <Badge kind="success">OK</Badge>;
}

function DaysText(batch: Batch): string {
  if (batch.daysToExpiry > 0) return `in ${batch.daysToExpiry} day${batch.daysToExpiry === 1 ? '' : 's'}`;
  return batch.daysToExpiry === 0 ? 'today' : `${-batch.daysToExpiry} day${batch.daysToExpiry === -1 ? '' : 's'} ago`;
}

/** Batches of one item with expiry status, stock-in and adjustment (US-INV-002, US-INV-003). */
export function BatchesPanel({ item, canManage, onBack }: BatchesPanelProps) {
  const [dialog, setDialog] = useState<StockDialogMode | null>(null);
  const load = useLoad(() => ListBatches(item.id), item.id);

  const columns: DataColumn<Batch>[] = [
    { key: 'number', header: 'Batch', Cell: (row) => row.batchNumber },
    { key: 'expiry', header: 'Expiry date', Cell: (row) => `${row.expiryDate} (${DaysText(row)})` },
    { key: 'quantity', header: `Quantity (${item.unit})`, Cell: (row) => row.quantityOnHand },
    {
      key: 'status',
      header: 'Status',
      Cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      Cell: (row) =>
        canManage ? (
          <Button variant="ghost" onClick={() => setDialog({ kind: 'adjust', batch: row })} aria-label={`Adjust batch ${row.batchNumber}`}>
            Adjust
          </Button>
        ) : null,
    },
  ];

  return (
    <section aria-label={`Batches of ${item.name}`}>
      <div className="inv-toolbar">
        <Button variant="secondary" onClick={onBack}>
          Back to items
        </Button>
        <h2 className="inv-heading">Batches and expiry: {item.name}</h2>
        {canManage && item.isActive ? <Button onClick={() => setDialog({ kind: 'in', itemId: item.id })}>Receive stock</Button> : null}
      </div>
      {!item.isActive ? <Banner kind="info">This item is inactive: stock cannot be received for it.</Banner> : null}
      {load.error ? <Banner kind="error">{load.error}</Banner> : null}
      {load.loading && !load.data ? (
        <Skeleton lines={3} />
      ) : (
        <DataTable
          caption={`Batches of ${item.name}`}
          columns={columns}
          rows={load.data ?? []}
          RowKey={(row) => row.id}
          emptyTitle="No batches yet"
          emptyMessage="Receive stock to create the first batch."
        />
      )}
      {dialog ? (
        <StockDialog
          mode={dialog}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            load.Reload();
          }}
        />
      ) : null}
    </section>
  );
}
