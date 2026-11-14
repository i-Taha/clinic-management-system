import { expect, type Locator, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';

export interface RxLineInput {
  dose: string;
  frequency: string;
  durationDays: string;
  quantity: string;
  instructions?: string;
}

/** Prescription list, editor, read-only view and print view. */
export class PrescriptionPage extends BasePage {
  readonly table: DataTable;
  private readonly warnings: Locator;

  constructor(page: Page) {
    super(page);
    this.table = new DataTable(page, 'Prescriptions');
    this.warnings = page.getByRole('region', { name: 'Advisory warnings' });
  }

  protected get pageName(): string {
    return 'Prescriptions';
  }

  async OpenNewForVisit(visitId: string): Promise<void> {
    await this.page.goto(`${this.GetPath()}/new?visitId=${visitId}`);
    await expect(this.Heading('New prescription')).toBeVisible();
  }

  async OpenForVisit(visitId: string): Promise<void> {
    await this.page.goto(`${this.GetPath()}?visitId=${visitId}`);
  }

  async OpenById(prescriptionId: string): Promise<void> {
    await this.page.goto(`${this.GetPath()}/${prescriptionId}`);
  }

  async StartNewFromList(): Promise<void> {
    await this.page.getByRole('link', { name: 'New prescription' }).click();
  }

  async ExpectNewButtonVisible(visible: boolean): Promise<void> {
    await expect(this.page.getByRole('link', { name: 'New prescription' })).toHaveCount(visible ? 1 : 0);
  }

  async AddDrug(search: string): Promise<void> {
    await this.Field('Find a drug in the catalogue').fill(search);
    await this.page.getByRole('list', { name: 'Catalogue matches' }).getByRole('button').first().click();
  }

  async FillLine(index: number, line: RxLineInput): Promise<void> {
    const n = index + 1;
    await this.page.getByLabel(`Dose for line ${n}`).fill(line.dose);
    await this.page.getByLabel(`Frequency for line ${n}`).fill(line.frequency);
    await this.page.getByLabel(`Days for line ${n}`).fill(line.durationDays);
    await this.page.getByLabel(`Quantity for line ${n}`).fill(line.quantity);
    await this.page.getByLabel(`Instructions for line ${n}`).fill(line.instructions ?? '');
  }

  async SaveAndIssue(): Promise<void> {
    await this.Button('Save and issue').click();
  }

  async SaveDraft(): Promise<void> {
    await this.Button('Save draft').click();
  }

  async ExpectIssued(): Promise<void> {
    await expect(this.page).toHaveURL(/\/prescriptions\/[0-9a-f-]{36}$/);
    await expect(this.page.getByText('Issued', { exact: false }).first()).toBeVisible();
  }

  async ExpectDraftSaved(): Promise<void> {
    await expect(this.page).toHaveURL(/\/prescriptions\/[0-9a-f-]{36}$/);
  }

  async ExpectLineFieldError(): Promise<void> {
    await expect(this.page.locator('.rx-error').first()).toBeVisible();
  }

  async ExpectAllergyWarning(drugFragment: string): Promise<void> {
    await expect(this.warnings).toBeVisible();
    await expect(this.warnings).toContainText('Allergy');
    await expect(this.warnings).toContainText(drugFragment);
  }

  async ExpectNoWarning(): Promise<void> {
    await expect(this.warnings).toHaveCount(0);
  }

  async ExpectOverrideReasonRequired(): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: 'A reason is required to continue' })).toBeVisible();
  }

  async EnterOverrideReason(reason: string): Promise<void> {
    await this.Field('Reason for continuing despite the warning').fill(reason);
  }

  async ExpectOverrideRecorded(reason: string): Promise<void> {
    const banner = this.page.getByRole('status').filter({ hasText: 'Advisory warning overridden' });
    await expect(banner).toContainText(reason);
  }

  async ExpectStatus(statusText: string): Promise<void> {
    await expect(this.page.getByRole('main').locator('.cms-badge').filter({ hasText: new RegExp(`^${statusText}$`) }).first()).toBeVisible();
  }

  async OpenPrintView(): Promise<void> {
    await this.page.getByRole('link', { name: 'Print view' }).click();
  }

  async ExpectPrintView(patientName: string, drugName: string, notice: string): Promise<void> {
    await expect(this.page).toHaveURL(/\/print$/);
    await expect(this.page.getByText(patientName).first()).toBeVisible();
    await expect(this.page.getByText(drugName).first()).toBeVisible();
    await expect(this.page.getByText(notice, { exact: false }).first()).toBeVisible();
  }

  async ExpectPrintLinkVisible(visible: boolean): Promise<void> {
    await expect(this.page.getByRole('link', { name: 'Print view' })).toHaveCount(visible ? 1 : 0);
  }

  async CancelPrescription(reason: string): Promise<void> {
    await this.Button('Cancel prescription').click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel('Reason for cancelling').fill(reason);
    await dialog.getByRole('button', { name: 'Cancel prescription' }).click();
  }
}
