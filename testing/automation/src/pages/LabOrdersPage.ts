import { expect, type Locator, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';

/** Lab orders list: order a test (doctor) and enter results (nurse). */
export class LabOrdersPage extends BasePage {
  readonly table: DataTable;
  private readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.table = new DataTable(page, 'Lab orders');
    this.dialog = page.getByRole('dialog');
  }

  protected get pageName(): string {
    return 'LabOrders';
  }

  async OpenForVisit(visitId: string): Promise<void> {
    await this.page.goto(`${this.GetPath()}?visitId=${visitId}`);
  }

  async OrderTest(testName: string, priority: 'Routine' | 'Urgent'): Promise<void> {
    await this.Field('Test').selectOption({ label: testName });
    await this.Field('Priority').selectOption({ label: priority });
    await this.Button('Save order').click();
  }

  async ExpectOrdered(testName: string): Promise<void> {
    const row = this.table.RowContaining(testName).first();
    await expect(row).toContainText('ordered');
  }

  async ExpectOrderFormVisible(visible: boolean): Promise<void> {
    await expect(this.Button('Save order')).toHaveCount(visible ? 1 : 0);
  }

  async ExpectEnterResultVisible(testName: string, visible: boolean): Promise<void> {
    await expect(this.table.RowContaining(testName).first().getByRole('button', { name: 'Enter result' })).toHaveCount(visible ? 1 : 0);
  }

  async EnterResult(testName: string, value: string, unit: string, flag: string): Promise<void> {
    await this.table.RowContaining(testName).first().getByRole('button', { name: 'Enter result' }).click();
    await this.dialog.getByLabel('Result (text or number)').fill(value);
    await this.dialog.getByLabel('Unit', { exact: true }).fill(unit);
    await this.dialog.getByLabel('Abnormal flag (your assessment)').selectOption({ label: flag });
    await this.dialog.getByRole('button', { name: 'Save result' }).click();
  }

  async ExpectResult(testName: string, value: string, flag: string): Promise<void> {
    const row = this.table.RowContaining(testName).first();
    await expect(row).toContainText('resulted');
    await expect(row).toContainText(value);
    await expect(row).toContainText(flag);
  }

  async ExpectResultRequiresValue(testName: string): Promise<void> {
    await this.table.RowContaining(testName).first().getByRole('button', { name: 'Enter result' }).click();
    await this.dialog.getByRole('button', { name: 'Save result' }).click();
    await expect(this.dialog.getByRole('alert')).toContainText('Enter the result');
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }
}
