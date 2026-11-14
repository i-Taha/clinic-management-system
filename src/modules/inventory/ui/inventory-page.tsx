import { useState } from 'react';
import { Banner, Skeleton, Tabs, type TabDef } from '../../../shared/ui-kit';
import { AlertsPanel } from './alerts-panel';
import { BatchesPanel } from './batches-panel';
import { GetPermissions, type Item } from './inventory-api';
import { ItemsPanel } from './items-panel';
import { useLoad } from './use-load';
import { WorklistPanel } from './worklist-panel';

function BuildTabs(granted: string[]): TabDef[] {
  const list: TabDef[] = [{ id: 'items', label: 'Items' }];
  if (granted.includes('inventory.dispense')) list.push({ id: 'worklist', label: 'Dispense worklist' });
  list.push({ id: 'alerts', label: 'Alerts' });
  return list;
}

function ItemsTab({ canManage, batchItem, onSelect }: { canManage: boolean; batchItem: Item | null; onSelect: (item: Item | null) => void }) {
  return batchItem ? (
    <BatchesPanel item={batchItem} canManage={canManage} onBack={() => onSelect(null)} />
  ) : (
    <ItemsPanel canManage={canManage} onOpenBatches={onSelect} />
  );
}

/** Inventory / Pharmacy page: items (with batches), dispense worklist and alerts, filtered by permission. */
export function InventoryPage() {
  const permissions = useLoad(GetPermissions, 'permissions');
  const [tab, setTab] = useState('items');
  const [batchItem, setBatchItem] = useState<Item | null>(null);

  if (permissions.error) return <Banner kind="error">{permissions.error}</Banner>;
  if (!permissions.data) return <Skeleton lines={4} />;

  const canManage = permissions.data.includes('inventory.manage');
  return (
    <div className="inv-page">
      <h1>Inventory</h1>
      <Tabs
        tabs={BuildTabs(permissions.data)}
        activeId={tab}
        onChange={(id) => {
          setTab(id);
          setBatchItem(null);
        }}
      >
        {tab === 'items' ? <ItemsTab canManage={canManage} batchItem={batchItem} onSelect={setBatchItem} /> : null}
        {tab === 'worklist' ? <WorklistPanel /> : null}
        {tab === 'alerts' ? <AlertsPanel /> : null}
      </Tabs>
    </div>
  );
}
