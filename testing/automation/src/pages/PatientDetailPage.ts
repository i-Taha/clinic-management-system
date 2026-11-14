import { expect, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

/** Patient detail: overview, allergies & conditions, deactivate. */
export class PatientDetailPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  protected get pageName(): string {
    return 'Patients';
  }

  async OpenById(patientId: string): Promise<void> {
    await this.page.goto(`${this.GetPath()}/${patientId}`);
  }

  async ExpectPatient(lastName: string, firstName: string): Promise<void> {
    await expect(this.Heading(`${lastName}, ${firstName}`, 1)).toBeVisible();
  }

  async ExpectMaskedView(masked: boolean): Promise<void> {
    await expect(this.page.getByText('Masked view', { exact: true })).toHaveCount(masked ? 1 : 0);
  }

  /** Reads the value cell for a demographics label (dt/dd). */
  async ExpectDemographic(label: string, value: string | RegExp): Promise<void> {
    const term = this.page.locator('dt', { hasText: new RegExp(`^${label}$`) });
    await expect(term.locator('xpath=following-sibling::dd[1]')).toHaveText(value);
  }

  async ExpectDemographicAbsent(label: string): Promise<void> {
    await expect(this.page.locator('dt', { hasText: new RegExp(`^${label}$`) })).toHaveCount(0);
  }

  async ExpectTab(name: string, visible: boolean): Promise<void> {
    await expect(this.page.getByRole('tab', { name })).toHaveCount(visible ? 1 : 0);
  }

  async OpenTab(name: string): Promise<void> {
    await this.page.getByRole('tab', { name }).click();
    await expect(this.page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
  }

  async AddAllergy(substance: string, reaction: string, severityLabel: string): Promise<void> {
    await this.Field('Substance *').fill(substance);
    await this.Field('Reaction').fill(reaction);
    await this.Field('Severity').selectOption({ label: severityLabel });
    await this.Button('Add allergy').click();
  }

  async ExpectAllergyListed(substance: string): Promise<void> {
    await expect(this.page.getByRole('main').getByRole('listitem').filter({ hasText: substance }).first()).toBeVisible();
  }

  async ExpectAllergyBanner(substance: string): Promise<void> {
    await expect(this.page.getByRole('status').filter({ hasText: 'Allergies' }).filter({ hasText: substance })).toBeVisible();
  }

  async ExpectAllergyFormVisible(visible: boolean): Promise<void> {
    await expect(this.Button('Add allergy')).toHaveCount(visible ? 1 : 0);
  }

  async ExpectFieldError(text: string | RegExp): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: text }).first()).toBeVisible();
  }

  async MarkNoKnownAllergies(): Promise<void> {
    await this.Button('Mark "No known allergies"').click();
  }

  async RemoveAllergy(substance: string): Promise<void> {
    await this.page.getByRole('listitem').filter({ hasText: substance }).getByRole('button', { name: 'Remove' }).click();
    await this.page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  }

  async ExpectNoActiveAllergies(): Promise<void> {
    await expect(this.page.getByText('No active allergies')).toBeVisible();
  }

  async Deactivate(reason: string): Promise<void> {
    await this.Button('Deactivate').click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel('Reason *').fill(reason);
    await dialog.getByRole('button', { name: 'Deactivate' }).click();
  }

  async ExpectDeactivated(): Promise<void> {
    await expect(this.page.getByText('Deactivated patient')).toBeVisible();
  }

  async ExpectEditLinkVisible(visible: boolean): Promise<void> {
    await expect(this.page.getByRole('link', { name: 'Edit', exact: true })).toHaveCount(visible ? 1 : 0);
  }

  async EditContact(newAddress: string, newPhone: string, reason: string): Promise<void> {
    await this.page.getByRole('link', { name: 'Edit', exact: true }).click();
    await this.Field('Address').fill(newAddress);
    await this.Field('Phone *').fill(newPhone);
    const reasonField = this.page.getByLabel(/Reason/);
    if (await reasonField.count()) await reasonField.first().fill(reason);
    await this.page.getByRole('button', { name: /Save/ }).click();
  }
}
