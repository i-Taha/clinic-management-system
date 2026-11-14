import { api } from '../../../shared/ui-kit';

export type ItemCategory = 'medicine' | 'supply';
export type BatchStatus = 'ok' | 'near_expiry' | 'expired';

export interface Item {
  id: string;
  sku: string;
  name: string;
  category: ItemCategory;
  unit: string;
  reorderLevel: number;
  isActive: boolean;
  availableQuantity: number;
  onHandQuantity: number;
  isLowStock: boolean;
}

export interface Batch {
  id: string;
  itemId: string;
  batchNumber: string;
  expiryDate: string;
  quantityOnHand: number;
  unitCostCents: number | null;
  status: BatchStatus;
  daysToExpiry: number;
}

export interface LowStockAlert {
  itemId: string;
  sku: string;
  name: string;
  unit: string;
  reorderLevel: number;
  availableQuantity: number;
}

export interface ExpiryAlert {
  batchId: string;
  itemId: string;
  itemName: string;
  batchNumber: string;
  expiryDate: string;
  daysToExpiry: number;
  quantityOnHand: number;
}

export interface Alerts {
  lowStock: LowStockAlert[];
  nearExpiry: ExpiryAlert[];
  expired: ExpiryAlert[];
  nearExpiryDays: number;
}

export interface WorklistLine {
  lineId: string;
  prescriptionId: string;
  itemId: string | null;
  drugName: string;
  quantity: number;
  dispensedQuantity: number;
  remainingQuantity: number;
  itemName: string | null;
  availableQuantity: number | null;
}

export interface Worklist {
  available: boolean;
  lines: WorklistLine[];
}

export interface ItemFilter {
  q: string;
  category: '' | ItemCategory;
  lowStock: boolean;
}

export interface ItemInput {
  sku: string;
  name: string;
  category: ItemCategory;
  unit: string;
  reorderLevel: number;
}

export async function ListItems(filter: ItemFilter): Promise<Item[]> {
  const params = new URLSearchParams({ pageSize: '100' });
  if (filter.q.trim()) params.set('q', filter.q.trim());
  if (filter.category) params.set('category', filter.category);
  if (filter.lowStock) params.set('lowStock', 'true');
  return (await api.Get<Item[]>(`/inventory/items?${params.toString()}`)).data;
}

export async function CreateItem(input: ItemInput): Promise<Item> {
  return (await api.Post<Item>('/inventory/items', input)).data;
}

export async function UpdateItem(id: string, changes: Partial<Omit<ItemInput, 'sku'>> & { isActive?: boolean }): Promise<Item> {
  return (await api.Patch<Item>(`/inventory/items/${id}`, changes)).data;
}

export async function ListBatches(itemId: string): Promise<Batch[]> {
  return (await api.Get<Batch[]>(`/inventory/items/${itemId}/batches`)).data;
}

export async function ReceiveStock(
  itemId: string,
  input: { batchNumber: string; expiryDate: string; quantity: number; unitCostCents?: number },
): Promise<Batch> {
  return (await api.Post<Batch>(`/inventory/items/${itemId}/batches`, input)).data;
}

export async function AdjustStock(input: { batchId: string; quantityDelta: number; reason: string }): Promise<Batch> {
  return (await api.Post<Batch>('/inventory/stock/adjust', input)).data;
}

export async function GetAlerts(): Promise<Alerts> {
  return (await api.Get<Alerts>('/inventory/alerts')).data;
}

export async function GetWorklist(): Promise<Worklist> {
  return (await api.Get<Worklist>('/dispensations/worklist')).data;
}

export async function Dispense(input: {
  prescriptionLineId: string;
  quantity: number;
  idempotencyKey: string;
}): Promise<{ totalQuantity: number; replayed: boolean }> {
  return (await api.Post<{ totalQuantity: number; replayed: boolean }>('/dispensations', input)).data;
}

export async function GetPermissions(): Promise<string[]> {
  return (await api.Get<{ permissions: string[] }>('/auth/me')).data.permissions;
}
