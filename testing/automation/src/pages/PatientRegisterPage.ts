import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

export interface PatientForm {
  firstName: string;
  lastName: string;
  /** yyyy-mm-dd or empty. */
  birthDate: string;
  sex?: string;
  phone: string;
  email?: string;
  address?: string;
  emergencyName?: string;
  emergencyPhone?: string;
}

/** Register-patient form incl. duplicate warning and privacy notice acknowledgment. */
export class PatientRegisterPage extends BasePage {
  private readonly submitButton: Locator;

  constructor(page: Page) {
    super(page);
    this.submitButton = page.getByRole('button', { name: 'Register patient' });
  }

  protected get pageName(): string {
    return 'NewPatient';
  }

  async Fill(form: PatientForm): Promise<void> {
    await this.Field('First name *').fill(form.firstName);
    await this.Field('Last name *').fill(form.lastName);
    if (form.birthDate) await this.Field('Date of birth *').fill(form.birthDate);
    if (form.sex) await this.Field('Sex *').selectOption({ label: form.sex });
    await this.Field('Phone *').fill(form.phone);
    if (form.email) await this.Field('Email').fill(form.email);
    if (form.address) await this.Field('Address').fill(form.address);
    if (form.emergencyName) await this.Field('Contact name').fill(form.emergencyName);
    if (form.emergencyPhone) await this.Field('Contact phone').fill(form.emergencyPhone);
  }

  /** Records the acknowledgment; the notice version is typed when the clinic has not configured a notice text. */
  async AcknowledgePrivacyNotice(version: string): Promise<void> {
    await this.page.getByLabel('Patient acknowledged the privacy notice').check();
    const versionField = this.Field('Notice version *');
    if ((await versionField.inputValue()) === '') await versionField.fill(version);
  }

  async Submit(): Promise<void> {
    await this.submitButton.click();
  }

  async ExpectRegistered(): Promise<void> {
    await expect(this.page).toHaveURL(/\/patients\/[0-9a-f-]{36}$/);
    await this.ExpectToast(/Patient registered \(MRN-\d+\)/);
  }

  async ExpectFieldError(text: string | RegExp): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: text }).first()).toBeVisible();
  }

  async ExpectDuplicateWarning(matchPatientText: string): Promise<void> {
    const warning = this.page.getByRole('status').filter({ hasText: 'Possible duplicate patient' });
    await expect(warning).toBeVisible();
    await expect(warning).toContainText(matchPatientText);
  }

  async RegisterAnywayWithReason(reason: string): Promise<void> {
    await this.Field('Reason for registering anyway *').fill(reason);
    await this.Button('Register as a new patient anyway').click();
  }

  async ExpectRegisterAnywayRequiresReason(): Promise<void> {
    await this.Button('Register as a new patient anyway').click();
    await this.ExpectFieldError(/reason|required/i);
  }

  async GoBackAndEdit(): Promise<void> {
    await this.Button('Go back and edit').click();
  }
  /** Labels of fields that are NOT marked aria-invalid or do not point (aria-describedby) at a visible, non-empty message. */
  async FieldsWithoutLinkedError(labels: string[]): Promise<string[]> {
    const broken: string[] = [];
    for (const label of labels) {
      const field = this.Field(label);
      const invalid = await field.getAttribute('aria-invalid');
      const ids = ((await field.getAttribute('aria-describedby')) ?? '').split(/\s+/).filter(Boolean);
      let linked = false;
      for (const id of ids) {
        const text = await this.page.locator(`[id="${id}"]`).first().textContent();
        if ((text ?? '').trim() !== '') linked = true;
      }
      if (invalid !== 'true' || !linked) broken.push(label);
    }
    return broken;
  }

  /** The error summary / field messages sit in a live region (role alert or aria-live) so screen readers announce them. */
  async ExpectErrorsAnnounced(): Promise<void> {
    await expect(this.page.locator('[role="alert"], [aria-live="assertive"], [aria-live="polite"]').filter({ hasText: /\S/ }).first()).toBeVisible();
  }
}
