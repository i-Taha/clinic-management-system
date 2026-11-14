import { expect, type Download, type Locator, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';

/** Audit log viewer: filters, integrity verification, export. */
export class AuditPage extends BasePage {
  readonly entries: DataTable;
  private readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.entries = new DataTable(page, 'Audit entries, newest first');
    this.dialog = page.getByRole('dialog');
  }

  protected get pageName(): string {
    return 'Audit';
  }

  async ExpectLoaded(): Promise<void> {
    await expect(this.Heading('Audit log', 1)).toBeVisible();
    await expect(this.page.getByRole('status').filter({ hasText: /Showing \d+ entries/ })).toBeVisible();
  }

  async FilterByAction(action: string): Promise<void> {
    await this.Field('Action').fill(action);
    await this.Button('Apply filters').click();
  }

  async ExpectOnlyAction(action: string): Promise<void> {
    await expect(this.entries.RowContaining(action).first()).toBeVisible();
    const actionCells = this.page.getByRole('table', { name: 'Audit entries, newest first' }).locator('tbody tr td:nth-child(4)');
    await expect(actionCells.first()).toHaveText(action);
    const texts = await actionCells.allTextContents();
    expect(texts.every((text) => text === action)).toBe(true);
  }

  async ExpectNoEntries(): Promise<void> {
    await expect(this.page.getByText('No audit entries match')).toBeVisible();
  }

  async ExpectEntry(text: string | RegExp): Promise<void> {
    await expect(this.entries.RowContaining(typeof text === 'string' ? text : '').filter({ hasText: text }).first()).toBeVisible();
  }

  async VerifyChain(): Promise<void> {
    await this.Button('Verify chain').click();
  }

  async ExpectChainValid(): Promise<void> {
    await expect(this.page.getByText('Chain valid', { exact: true })).toBeVisible();
    await expect(this.page.getByText('Never', { exact: true })).toHaveCount(0);
  }

  async ExpectIntegrityFailureBanner(visible: boolean): Promise<void> {
    await expect(this.page.getByText('Audit log integrity failure')).toHaveCount(visible ? 1 : 0, { timeout: 2000 });
  }

  async ExportRequiresReason(): Promise<void> {
    await this.Button('Export CSV').click();
    await this.dialog.getByRole('button', { name: 'Export CSV' }).click();
    await expect(this.dialog.getByRole('alert')).toContainText('A reason is required to export audit data');
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async ExportWithReason(reason: string): Promise<Download> {
    await this.Button('Export CSV').click();
    await this.dialog.getByLabel('Reason for export').fill(reason);
    const downloadPromise = this.page.waitForEvent('download');
    await this.dialog.getByRole('button', { name: 'Export CSV' }).click();
    return downloadPromise;
  }

  async ResetFilters(): Promise<void> {
    await this.Button('Reset').click();
  }
}
