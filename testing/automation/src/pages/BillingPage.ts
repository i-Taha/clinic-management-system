import { expect, type Locator, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';
import { InvoiceEditorPage } from './InvoiceEditorPage';

/** Billing: invoices list, service catalogue and refund requests (tabs). */
export class BillingPage extends BasePage {
  readonly invoices: DataTable;
  readonly refunds: DataTable;
  readonly services: DataTable;
  private readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.invoices = new DataTable(page, 'Invoices');
    this.refunds = new DataTable(page, 'Refund requests');
    this.services = new DataTable(page, 'Services');
    this.dialog = page.getByRole('dialog');
  }

  protected get pageName(): string {
    return 'Billing';
  }

  async OpenTab(name: 'Invoices' | 'Service catalogue' | 'Refund requests'): Promise<void> {
    await this.page.getByRole('tab', { name }).click();
    await expect(this.page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
  }

  async ExpectTabs(names: string[]): Promise<void> {
    await expect(this.page.getByRole('tab')).toHaveText(names);
  }

  async OpenInvoiceByNumber(invoiceNumber: string): Promise<InvoiceEditorPage> {
    await this.invoices.RowContaining(invoiceNumber).getByRole('button', { name: invoiceNumber }).click();
    return new InvoiceEditorPage(this.page);
  }

  async OpenInvoiceOfPatient(patientName: string): Promise<InvoiceEditorPage> {
    const row = this.invoices.RowContaining(patientName).first();
    await row.getByRole('button').first().click();
    return new InvoiceEditorPage(this.page);
  }

  async FilterStatus(label: string): Promise<void> {
    await this.Field('Status').selectOption({ label });
  }

  async ExpectInvoiceRow(patientName: string, status: string): Promise<void> {
    await expect(this.invoices.RowContaining(patientName).first()).toContainText(status);
  }

  async CreateInvoiceForVisit(visitId: string): Promise<void> {
    await this.Button('New invoice').click();
    await this.dialog.getByLabel('Visit ID').fill(visitId);
    await this.dialog.getByRole('button', { name: 'Create draft' }).click();
  }

  async ExpectDuplicateInvoiceError(text: string | RegExp): Promise<void> {
    await expect(this.dialog.getByRole('alert').filter({ hasText: text })).toBeVisible();
  }

  async ExpectNewInvoiceButtonVisible(visible: boolean): Promise<void> {
    await expect(this.Button('New invoice')).toHaveCount(visible ? 1 : 0);
  }

  async AddService(code: string, name: string, price: string): Promise<void> {
    await this.Button('New service').click();
    await this.dialog.getByLabel('Code', { exact: true }).fill(code);
    await this.dialog.getByLabel('Name', { exact: true }).fill(name);
    await this.dialog.getByLabel('Price (USD)').fill(price);
    await this.dialog.getByRole('button', { name: 'Save' }).click();
  }

  async ExpectDialogError(text: string | RegExp): Promise<void> {
    await expect(this.dialog.getByRole('alert').filter({ hasText: text }).first()).toBeVisible();
  }

  async CloseDialog(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async ExpectServiceListed(code: string, price: string): Promise<void> {
    const row = this.services.RowContaining(code).first();
    await expect(row).toContainText(price);
  }

  async DecideRefund(invoiceNumber: string, decision: 'Approve' | 'Reject', note: string): Promise<void> {
    await this.refunds.RowContaining(invoiceNumber).getByRole('button', { name: decision }).click();
    await this.dialog.getByLabel('Note (optional)').fill(note);
    await this.dialog.getByRole('button', { name: decision, exact: true }).click();
  }

  async ExpectRefundRequested(invoiceNumber: string): Promise<void> {
    await expect(this.refunds.RowContaining(invoiceNumber).first()).toContainText('requested');
  }

  async ExpectRefundCount(invoiceNumber: string, count: number): Promise<void> {
    await expect(this.refunds.RowContaining(invoiceNumber)).toHaveCount(count);
  }

  async ShowRefundsWithStatus(label: string): Promise<void> {
    await this.page.getByRole('region', { name: 'Refund requests' }).getByLabel('Show').selectOption({ label });
  }
}
