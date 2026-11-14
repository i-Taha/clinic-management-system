import { expect, type Locator, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';

/** Invoice editor/detail: lines, discount, totals, issue, payments, refund request, print. */
export class InvoiceEditorPage extends BasePage {
  readonly lines: DataTable;
  readonly payments: DataTable;
  private readonly dialog: Locator;
  private readonly totals: Locator;

  constructor(page: Page) {
    super(page);
    this.lines = new DataTable(page, 'Invoice lines');
    this.payments = new DataTable(page, 'Payments');
    this.dialog = page.getByRole('dialog');
    this.totals = page.locator('dl.bil-totals');
  }

  protected get pageName(): string {
    return 'Billing';
  }

  async ExpectInvoice(invoiceNumber: string, status: string): Promise<void> {
    const heading = this.page.locator('h2.bil-heading').filter({ hasText: invoiceNumber });
    await expect(heading).toContainText(status);
  }

  async AddServiceByCode(code: string, quantity = '1'): Promise<void> {
    const select = this.Field('Service');
    await select.selectOption({ label: await this.OptionLabelStartingWith(select, code) });
    await this.Field('Quantity').fill(quantity);
    const rows = this.page.getByRole('table', { name: 'Invoice lines' }).locator('tbody tr');
    const before = (await rows.filter({ has: this.page.getByRole('cell') }).count());
    await this.Button('Add service').click();
    // Wait until the line is saved: a second click on a stale form would overwrite the first line (see E2E-1 notes).
    await expect(rows.filter({ has: this.page.getByRole('cell') })).toHaveCount(before + 1);
  }

  private async OptionLabelStartingWith(select: Locator, prefix: string): Promise<string> {
    const option = select.locator('option').filter({ hasText: new RegExp(`^${prefix} - `) });
    await expect(option).toHaveCount(1);
    return (await option.textContent()) ?? '';
  }

  async ExpectLine(description: string): Promise<void> {
    await expect(this.lines.RowContaining(description).first()).toBeVisible();
  }

  async ApplyDiscount(amount: string, reason: string): Promise<void> {
    await this.Field('Discount (USD)').fill(amount);
    if (reason) await this.Field('Discount reason').fill(reason);
    await this.Button('Apply discount').click();
  }

  async ExpectDiscountReasonRequired(): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: 'A reason is required for a discount' })).toBeVisible();
  }

  async ExpectTotal(label: 'Subtotal' | 'Discount' | 'Tax' | 'Total' | 'Paid' | 'Balance due', value: string): Promise<void> {
    const term = this.totals.locator('dt').filter({ hasText: new RegExp(`^${label}`) });
    await expect(term.locator('xpath=following-sibling::dd[1]')).toHaveText(value);
  }

  async Issue(): Promise<void> {
    await this.Button('Issue invoice').click();
  }

  async ExpectActionVisible(name: string, visible: boolean): Promise<void> {
    await expect(this.Button(name)).toHaveCount(visible ? 1 : 0);
  }

  async OpenPaymentDialog(): Promise<void> {
    await this.Button('Record payment').click();
    await expect(this.dialog).toBeVisible();
  }

  async PayCash(amount: string): Promise<void> {
    await this.OpenPaymentDialog();
    await this.dialog.getByLabel('Amount (USD)').fill(amount);
    await this.dialog.getByRole('button', { name: 'Record payment' }).click();
  }

  async PaySimulatedCard(amount: string, outcome: string): Promise<void> {
    await this.OpenPaymentDialog();
    await this.dialog.getByLabel('Method').selectOption({ label: 'Card (SIMULATED)' });
    await this.dialog.getByLabel('Amount (USD)').fill(amount);
    await this.dialog.getByLabel('Simulated terminal result').selectOption({ label: outcome });
    await this.dialog.getByRole('button', { name: 'Record payment' }).click();
  }

  async ExpectCardFormWarnsSimulated(): Promise<void> {
    await this.OpenPaymentDialog();
    await this.dialog.getByLabel('Method').selectOption({ label: 'Card (SIMULATED)' });
    await expect(this.dialog.getByRole('note')).toContainText('No real card is charged');
    await expect(this.dialog.getByLabel(/card number/i)).toHaveCount(0);
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async ExpectPaymentError(text: string | RegExp): Promise<void> {
    await expect(this.dialog.getByRole('alert').filter({ hasText: text }).first()).toBeVisible();
  }

  async CloseDialog(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async ExpectPayment(amount: string, simulated: boolean): Promise<void> {
    const row = this.payments.RowContaining(amount).first();
    await expect(row).toBeVisible();
    if (simulated) await expect(row).toContainText('SIMULATED');
  }

  async RequestRefund(amount: string, reason: string): Promise<void> {
    await this.Button('Request refund').click();
    await this.dialog.getByLabel('Refund amount (USD)').fill(amount);
    await this.dialog.getByLabel('Reason', { exact: true }).fill(reason);
    await this.dialog.getByRole('button', { name: 'Request refund' }).click();
  }

  async ExpectRefundTooHighRejected(amount: string, reason: string): Promise<void> {
    await this.Button('Request refund').click();
    await this.dialog.getByLabel('Refund amount (USD)').fill(amount);
    await this.dialog.getByLabel('Reason', { exact: true }).fill(reason);
    await this.dialog.getByRole('button', { name: 'Request refund' }).click();
    await expect(this.dialog.getByRole('alert').first()).toBeVisible();
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async Void(reason: string): Promise<void> {
    await this.Button('Void', this.page.getByRole('main')).first().click();
    await this.dialog.getByLabel('Reason').fill(reason);
    await this.dialog.getByRole('button', { name: 'Void invoice' }).click();
  }

  async OpenPrint(): Promise<void> {
    await this.Button('Print').click();
  }

  async ExpectPrintView(invoiceNumber: string): Promise<void> {
    await expect(this.page.getByText(`Invoice ${invoiceNumber}`).first()).toBeVisible();
  }

  async BackToList(): Promise<void> {
    await this.Button('Back to invoices').click();
  }
}
