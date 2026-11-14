import { expect, type Locator, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';
import { PatientDetailPage } from './PatientDetailPage';
import { PatientRegisterPage } from './PatientRegisterPage';

/** Patient list with search. */
export class PatientListPage extends BasePage {
  readonly table: DataTable;
  private readonly searchForm: Locator;

  constructor(page: Page) {
    super(page);
    this.table = new DataTable(page, 'Patients');
    this.searchForm = page.getByRole('search', { name: 'Search patients' });
  }

  protected get pageName(): string {
    return 'Patients';
  }

  async SearchFor(text: string): Promise<void> {
    await this.searchForm.getByLabel('Search', { exact: true }).fill(text);
    await this.searchForm.getByRole('button', { name: 'Search' }).click();
  }

  async ExpectResultCount(count: number): Promise<void> {
    const text = count === 1 ? '1 patient found' : `${count} patients found`;
    await expect(this.page.getByText(text, { exact: true })).toBeVisible();
  }

  async ExpectPatientListed(lastName: string, firstName: string): Promise<void> {
    await expect(this.table.RowContaining(`${lastName}, ${firstName}`).first()).toBeVisible();
  }

  async ExpectNoResults(): Promise<void> {
    await expect(this.page.getByText('No patients found')).toBeVisible();
  }

  async ExpectSearchHint(): Promise<void> {
    await expect(this.searchForm.getByRole('alert')).toBeVisible();
  }

  async ExpectPhoneMaskedInRow(lastName: string, maskedPrefix: string): Promise<void> {
    await expect(this.table.RowContaining(lastName).first()).toContainText(maskedPrefix);
  }

  async ExpectRegisterLinkVisible(visible: boolean): Promise<void> {
    await expect(this.page.getByRole('link', { name: 'Register patient' })).toHaveCount(visible ? 1 : 0);
  }

  async OpenRegister(): Promise<PatientRegisterPage> {
    await this.page.getByRole('link', { name: 'Register patient' }).click();
    return new PatientRegisterPage(this.page);
  }

  async OpenPatient(lastName: string): Promise<PatientDetailPage> {
    await this.table.RowContaining(lastName).first().getByRole('link').first().click();
    return new PatientDetailPage(this.page);
  }
}
