import { useContext, useState } from 'react';
import { Banner, Button, ConfirmDialog, DataTable, SelectField, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import { ToMessage } from './form-errors';
import { ListItems, UpdateItem, type Item, type ItemFilter } from './inventory-api';
import { ItemForm } from './item-form';
import { BuildItemColumns } from './items-columns';
import { useLoad } from './use-load';

interface ItemsPanelProps {
  canManage: boolean;
  onOpenBatches: (item: Item) => void;
}

const CATEGORY_FILTER = [
  { value: 'medicine', label: 'Medicines' },
  { value: 'supply', label: 'Supplies' },
];

function FilterBar({ filter, onChange }: { filter: ItemFilter; onChange: (next: ItemFilter) => void }) {
  return (
    <>
      <TextField label="Search" placeholder="Name or SKU" value={filter.q} onChange={(e) => onChange({ ...filter, q: e.target.value })} />
      <SelectField
        label="Category"
        placeholder="All"
        value={filter.category}
        options={CATEGORY_FILTER}
        onChange={(e) => onChange({ ...filter, category: e.target.value as ItemFilter['category'] })}
      />
      <label className="inv-check">
        <input type="checkbox" checked={filter.lowStock} onChange={(e) => onChange({ ...filter, lowStock: e.target.checked })} />
        Low stock only
      </label>
    </>
  );
}

function ToggleDialog({ item, onConfirm, onCancel }: { item: Item; onConfirm: () => void; onCancel: () => void }) {
  return (
    <ConfirmDialog
      title={item.isActive ? 'Deactivate item?' : 'Reactivate item?'}
      message={
        item.isActive
          ? `${item.name} can no longer be prescribed. Existing stock and history are kept.`
          : `${item.name} will be available for prescribing again.`
      }
      confirmLabel={item.isActive ? 'Deactivate' : 'Reactivate'}
      destructive={item.isActive}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

/** Items list with search, filters, create/edit form and (de)activation (US-INV-001). */
export function ItemsPanel({ canManage, onOpenBatches }: ItemsPanelProps) {
  const toast = useContext(ToastContext);
  const [filter, setFilter] = useState<ItemFilter>({ q: '', category: '', lowStock: false });
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const [toggling, setToggling] = useState<Item | null>(null);
  const load = useLoad(() => ListItems(filter), JSON.stringify(filter));

  async function ConfirmToggle(): Promise<void> {
    if (!toggling) return;
    try {
      await UpdateItem(toggling.id, { isActive: !toggling.isActive });
      toast.Show(toggling.isActive ? 'Item deactivated' : 'Item reactivated', 'success');
      load.Reload();
    } catch (cause) {
      toast.Show(ToMessage(cause, 'Could not update the item'), 'error');
    } finally {
      setToggling(null);
    }
  }

  const columns = BuildItemColumns({ canManage, onOpenBatches, onEdit: setEditing, onToggle: setToggling });

  return (
    <section aria-label="Items">
      <div className="inv-toolbar">
        <FilterBar filter={filter} onChange={setFilter} />
        {canManage ? <Button onClick={() => setEditing('new')}>New item</Button> : null}
      </div>
      {load.error ? (
        <Banner kind="error">
          {load.error} <Button variant="secondary" onClick={load.Reload}>Retry</Button>
        </Banner>
      ) : null}
      {load.loading && !load.data ? (
        <Skeleton lines={4} />
      ) : (
        <DataTable
          caption="Inventory items"
          columns={columns}
          rows={load.data ?? []}
          RowKey={(row) => row.id}
          emptyTitle="No items found"
          emptyMessage={canManage ? 'Add the first item, or change the filters.' : 'Change the filters to see more.'}
        />
      )}
      {editing ? (
        <ItemForm
          item={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load.Reload();
          }}
        />
      ) : null}
      {toggling ? <ToggleDialog item={toggling} onConfirm={() => void ConfirmToggle()} onCancel={() => setToggling(null)} /> : null}
    </section>
  );
}
