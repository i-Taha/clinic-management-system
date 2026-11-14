import { expect, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';

/** Visits list with the start-a-visit form. */
export class VisitsPage extends BasePage {
  readonly table: DataTable;

  constructor(page: Page) {
    super(page);
    this.table = new DataTable(page, 'Open visits');
  }

  protected get pageName(): string {
    return 'Visits';
  }

  async StartWalkInVisit(patientId: string, doctorName: string): Promise<void> {
    const form = this.page.getByRole('form', { name: 'Start a visit' });
    await form.getByLabel('Start from', { exact: true }).selectOption({ label: 'Walk-in (patient and doctor)' });
    await form.getByLabel('Patient ID', { exact: true }).fill(patientId);
    await form.getByLabel('Doctor', { exact: true }).selectOption({ label: doctorName });
    await form.getByRole('button', { name: 'Start visit' }).click();
  }

  async ExpectOpenVisit(patientName: string): Promise<void> {
    await expect(this.table.RowContaining(patientName).first()).toContainText('Open');
  }

  async OpenVisitOf(patientName: string): Promise<void> {
    await this.table.RowContaining(patientName).first().getByRole('link').click();
  }

  async ExpectStartFormVisible(visible: boolean): Promise<void> {
    await expect(this.page.getByRole('form', { name: 'Start a visit' })).toHaveCount(visible ? 1 : 0);
  }
}
