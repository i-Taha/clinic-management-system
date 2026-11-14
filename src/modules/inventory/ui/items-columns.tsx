import { Badge, Button, type DataColumn } from '../../../shared/ui-kit';
import type { Item } from './inventory-api';

export interface ItemRowActions {
  canManage: boolean;
  onOpenBatches: (item: Item) => void;
  onEdit: (item: Item) => void;
  onToggle: (item: Item) => void;
}

function StatusBadges({ item }: { item: Item }) {
  return (
    <span className="inv-badges">
      {item.isActive ? <Badge kind="success">Active</Badge> : <Badge>Inactive</Badge>}
      {item.isLowStock ? <Badge kind="warning">Low stock</Badge> : null}
    </span>
  );
}

function RowActions({ item, actions }: { item: Item; actions: ItemRowActions }) {
  const toggleLabel = item.isActive ? 'Deactivate' : 'Reactivate';
  return (
    <span className="inv-row-actions">
      <Button variant="ghost" onClick={() => actions.onOpenBatches(item)} aria-label={`Batches for ${item.name}`}>
        Batches
      </Button>
      {actions.canManage ? (
        <>
          <Button variant="ghost" onClick={() => actions.onEdit(item)} aria-label={`Edit ${item.name}`}>
            Edit
          </Button>
          <Button variant="ghost" onClick={() => actions.onToggle(item)} aria-label={`${toggleLabel} ${item.name}`}>
            {toggleLabel}
          </Button>
        </>
      ) : null}
    </span>
  );
}

export function BuildItemColumns(actions: ItemRowActions): DataColumn<Item>[] {
  return [
    { key: 'sku', header: 'SKU', Cell: (row) => row.sku },
    { key: 'name', header: 'Name', Cell: (row) => row.name },
    { key: 'category', header: 'Category', Cell: (row) => (row.category === 'medicine' ? 'Medicine' : 'Supply') },
    { key: 'unit', header: 'Unit', Cell: (row) => row.unit },
    { key: 'available', header: 'Available', Cell: (row) => row.availableQuantity },
    { key: 'reorder', header: 'Reorder level', Cell: (row) => row.reorderLevel },
    { key: 'status', header: 'Status', Cell: (row) => <StatusBadges item={row} /> },
    { key: 'actions', header: 'Actions', Cell: (row) => <RowActions item={row} actions={actions} /> },
  ];
}
