import { expect, type Download, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

/** Reports catalogue and a single report page with filters, CSV export (reason required) and print. */
export class ReportsPage extends BasePage {
  private readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.dialog = page.getByRole('dialog');
  }

  protected get pageName(): string {
    return 'Reports';
  }

  async ExpectCatalogue(titles: string[]): Promise<void> {
    const cards = this.page.getByRole('main').getByRole('link').filter({ has: this.page.locator('.rpt-card__title') });
    await expect(cards.locator('.rpt-card__title')).toHaveText(titles);
  }

  async OpenReport(title: string): Promise<void> {
    await this.page.getByRole('link').filter({ hasText: title }).first().click();
    await expect(this.Heading(title, 1)).toBeVisible();
  }

  async OpenByName(name: string): Promise<void> {
    await this.page.goto(`${this.GetPath()}/${name}`);
  }

  async ExpectReportLoaded(): Promise<void> {
    await expect(this.page.locator('.rpt-report')).toBeVisible();
  }

  async RunWithRange(from: string, to: string): Promise<void> {
    await this.Field('From').fill(from);
    await this.Field('To').fill(to);
    await this.Button('Run report').click();
  }

  async ExpectRangeError(): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: 'End date must be on or after the start date' })).toBeVisible();
  }

  async ExpectExportVisible(visible: boolean): Promise<void> {
    await expect(this.Button('Export CSV')).toHaveCount(visible ? 1 : 0);
  }

  async ExportWithReason(reason: string): Promise<Download> {
    await this.Button('Export CSV').click();
    await this.dialog.getByLabel('Reason').fill(reason);
    const downloadPromise = this.page.waitForEvent('download');
    await this.dialog.getByRole('button', { name: 'Export', exact: true }).click();
    return downloadPromise;
  }

  async ExpectExportReasonRejected(reason: string): Promise<void> {
    await this.Button('Export CSV').click();
    await this.dialog.getByLabel('Reason').fill(reason);
    await this.dialog.getByRole('button', { name: 'Export', exact: true }).click();
    await expect(this.dialog.getByRole('alert')).toContainText('at least 5 characters');
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async ExpectNotAllowed(): Promise<void> {
    await expect(this.page.getByText(/does not exist or is not available to your role/)).toBeVisible();
  }
}
