import { Badge, Banner, Button, DataTable, EmptyState, Skeleton, type DataColumn } from '../../../shared/ui-kit';
import { GetAlerts, type ExpiryAlert, type LowStockAlert } from './inventory-api';
import { useLoad } from './use-load';

const LOW_COLUMNS: DataColumn<LowStockAlert>[] = [
  { key: 'item', header: 'Item', Cell: (row) => `${row.name} (${row.sku})` },
  { key: 'available', header: 'Available', Cell: (row) => `${row.availableQuantity} ${row.unit}` },
  { key: 'level', header: 'Reorder level', Cell: (row) => row.reorderLevel },
];

function ExpiryColumns(expired: boolean): DataColumn<ExpiryAlert>[] {
  return [
    { key: 'item', header: 'Item', Cell: (row) => row.itemName },
    { key: 'batch', header: 'Batch', Cell: (row) => row.batchNumber },
    { key: 'expiry', header: 'Expiry date', Cell: (row) => row.expiryDate },
    {
      key: 'days',
      header: expired ? 'Status' : 'Days left',
      Cell: (row) => (expired ? <Badge kind="danger">Expired</Badge> : row.daysToExpiry),
    },
    { key: 'quantity', header: 'Quantity', Cell: (row) => row.quantityOnHand },
  ];
}

/** Low-stock, near-expiry and expired alerts (US-INV-005). */
export function AlertsPanel() {
  const load = useLoad(GetAlerts, 'alerts');
  const alerts = load.data;
  const hasAny = alerts && alerts.lowStock.length + alerts.nearExpiry.length + alerts.expired.length > 0;

  return (
    <section aria-label="Alerts">
      <div className="inv-toolbar">
        <h2 className="inv-heading">Alerts</h2>
        <Button variant="secondary" onClick={load.Reload}>
          Refresh
        </Button>
      </div>
      {load.error ? <Banner kind="error">{load.error}</Banner> : null}
      {load.loading && !alerts ? <Skeleton lines={3} /> : null}
      {alerts && !hasAny ? <EmptyState title="No alerts" message="All items are above their reorder level and no batch is close to expiry." /> : null}
      {alerts && hasAny ? (
        <div className="inv-alerts">
          <h3>Low stock ({alerts.lowStock.length})</h3>
          <DataTable caption="Low stock items" columns={LOW_COLUMNS} rows={alerts.lowStock} RowKey={(row) => row.itemId} emptyTitle="No low-stock items" />
          <h3>Expiring within {alerts.nearExpiryDays} days ({alerts.nearExpiry.length})</h3>
          <DataTable caption="Near-expiry batches" columns={ExpiryColumns(false)} rows={alerts.nearExpiry} RowKey={(row) => row.batchId} emptyTitle="No batches near expiry" />
          <h3>Expired stock on hand ({alerts.expired.length})</h3>
          <DataTable caption="Expired batches" columns={ExpiryColumns(true)} rows={alerts.expired} RowKey={(row) => row.batchId} emptyTitle="No expired stock" />
        </div>
      ) : null}
    </section>
  );
}
