import { expect, type Locator, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';

/** Inventory: items, batches (stock-in/adjust), dispense worklist, alerts. */
export class InventoryPage extends BasePage {
  readonly items: DataTable;
  private readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.items = new DataTable(page, 'Inventory items');
    this.dialog = page.getByRole('dialog');
  }

  protected get pageName(): string {
    return 'Inventory';
  }

  async OpenTab(name: 'Items' | 'Dispense worklist' | 'Alerts'): Promise<void> {
    await this.page.getByRole('tab', { name }).click();
    await expect(this.page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
  }

  async ExpectTabs(names: string[]): Promise<void> {
    await expect(this.page.getByRole('tab')).toHaveText(names);
  }

  async SearchItems(text: string): Promise<void> {
    await this.page.getByRole('region', { name: 'Items' }).getByLabel('Search', { exact: true }).fill(text);
  }

  async ExpectItemListed(name: string): Promise<void> {
    await expect(this.items.RowContaining(name).first()).toBeVisible();
  }

  async ExpectManageButtonsVisible(visible: boolean): Promise<void> {
    await expect(this.Button('New item')).toHaveCount(visible ? 1 : 0);
  }

  async CreateItem(sku: string, name: string, category: string, unit: string, reorderLevel: string): Promise<void> {
    await this.Button('New item').click();
    await this.dialog.getByLabel('SKU').fill(sku);
    await this.dialog.getByLabel('Name', { exact: true }).fill(name);
    await this.dialog.getByLabel('Category').selectOption({ label: category });
    await this.dialog.getByLabel('Unit', { exact: true }).fill(unit);
    await this.dialog.getByLabel('Reorder level').fill(reorderLevel);
    await this.dialog.getByRole('button', { name: 'Save' }).click();
  }

  async ExpectDialogError(text: string | RegExp): Promise<void> {
    await expect(this.dialog.getByRole('alert').filter({ hasText: text }).first()).toBeVisible();
  }

  async CloseDialog(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async OpenBatches(itemName: string): Promise<void> {
    await this.items.RowContaining(itemName).first().getByRole('button').first().click();
    await expect(this.page.getByRole('heading', { name: /Batches and expiry/ })).toBeVisible();
  }

  async ReceiveStock(batchNumber: string, expiryDate: string, quantity: string): Promise<void> {
    await this.Button('Receive stock').click();
    await this.dialog.getByLabel('Batch number').fill(batchNumber);
    await this.dialog.getByLabel('Expiry date').fill(expiryDate);
    await this.dialog.getByLabel('Quantity received').fill(quantity);
    await this.dialog.getByRole('button', { name: 'Receive' }).click();
  }

  async ExpectBatch(batchNumber: string, quantity: string): Promise<void> {
    const batches = this.page.getByRole('table', { name: /^Batches of/ });
    const row = batches.getByRole('row').filter({ hasText: batchNumber });
    await expect(row).toContainText(quantity);
  }

  async ExpectBatchStatus(batchNumber: string, status: string): Promise<void> {
    const batches = this.page.getByRole('table', { name: /^Batches of/ });
    await expect(batches.getByRole('row').filter({ hasText: batchNumber })).toContainText(status);
  }

  async AdjustBatch(batchNumber: string, delta: string, reason: string): Promise<void> {
    await this.Button(`Adjust batch ${batchNumber}`).click();
    await this.dialog.getByLabel('Change in quantity').fill(delta);
    await this.dialog.getByLabel('Reason').fill(reason);
    await this.dialog.getByRole('button', { name: 'Record adjustment' }).click();
  }

  async ExpectAdjustRequiresReason(batchNumber: string, delta: string): Promise<void> {
    await this.Button(`Adjust batch ${batchNumber}`).click();
    await this.dialog.getByLabel('Change in quantity').fill(delta);
    await this.dialog.getByRole('button', { name: 'Record adjustment' }).click();
    await expect(this.dialog.getByRole('alert').filter({ hasText: 'A reason is required' })).toBeVisible();
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async Dispense(drugName: string, quantity: string): Promise<void> {
    await this.Button(`Dispense ${drugName}`).first().click();
    await this.dialog.getByLabel('Quantity to dispense').fill(quantity);
    await this.dialog.getByRole('button', { name: 'Dispense', exact: true }).click();
  }

  async ExpectWorklistLine(drugName: string): Promise<void> {
    await expect(this.page.getByRole('table', { name: 'Issued prescription lines' }).getByRole('row').filter({ hasText: drugName }).first()).toBeVisible();
  }

  async ExpectDispenseError(text: string | RegExp): Promise<void> {
    await expect(this.dialog.getByRole('alert').filter({ hasText: text })).toBeVisible();
  }

  async ExpectAlertListed(tableCaption: 'Low stock items' | 'Near-expiry batches' | 'Expired batches', text: string): Promise<void> {
    await expect(this.page.getByRole('table', { name: tableCaption })).toContainText(text);
  }

  async ExpectAvailable(itemName: string, quantity: string): Promise<void> {
    await expect(this.items.RowContaining(itemName).first()).toContainText(quantity);
  }
}
