import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

/** Visit workspace: vitals, history & exam, diagnosis, notes, complete. */
export class VisitWorkspacePage extends BasePage {
  private readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.dialog = page.getByRole('dialog');
  }

  protected get pageName(): string {
    return 'Visits';
  }

  async OpenById(visitId: string): Promise<void> {
    await this.page.goto(`${this.GetPath()}/${visitId}`);
    await expect(this.page.getByLabel('Patient banner')).toBeVisible();
  }

  async ExpectPatientBanner(patientName: string): Promise<void> {
    await expect(this.page.getByLabel('Patient banner')).toContainText(patientName);
  }

  async ExpectAllergyOnBanner(substance: string): Promise<void> {
    await expect(this.page.getByLabel('Patient banner')).toContainText(substance);
  }

  async OpenTab(name: string): Promise<void> {
    await this.page.getByRole('tab', { name }).click();
    await expect(this.page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
  }

  async ExpectTabs(names: string[]): Promise<void> {
    await expect(this.page.getByRole('tab')).toHaveText(names);
  }

  async RecordVitals(values: Record<string, string>): Promise<void> {
    for (const [label, value] of Object.entries(values)) {
      await this.page.getByLabel(label).first().fill(value);
    }
    await this.Button('Record vitals').click();
  }

  async ExpectVitalsRecorded(valueFragment: string): Promise<void> {
    await expect(this.page.getByRole('table', { name: 'Recorded vitals' })).toContainText(valueFragment);
  }

  async ExpectVitalsError(): Promise<void> {
    await expect(this.page.getByRole('alert').first()).toBeVisible();
  }

  async ExpectVitalsFormVisible(visible: boolean): Promise<void> {
    await expect(this.Button('Record vitals')).toHaveCount(visible ? 1 : 0);
  }

  async FillExam(chiefComplaint: string, plan: string, followUpDate: string): Promise<void> {
    await this.Field('Chief complaint').fill(chiefComplaint);
    await this.Field('Plan').fill(plan);
    await this.Field('Follow-up date').fill(followUpDate);
    await this.Button('Save', this.page.getByRole('tabpanel')).click();
  }

  async ExpectExamEditable(editable: boolean): Promise<void> {
    await expect(this.Field('Chief complaint')).toBeEditable({ editable });
  }

  async AddDiagnosisByCode(query: string, code: string): Promise<void> {
    await this.Field('Search by code or text').fill(query);
    await this.Button('Search').click();
    await this.page.getByRole('list', { name: 'Search results' }).getByRole('listitem').filter({ hasText: code }).getByRole('button', { name: 'Add' }).click();
  }

  async ExpectDiagnosis(code: string): Promise<void> {
    await expect(this.page.getByRole('table', { name: 'Diagnoses of this visit' })).toContainText(code);
  }

  async CreateDraftNote(body: string): Promise<void> {
    await this.Field('New note').fill(body);
    await this.Button('Save draft').first().click();
  }

  async ExpectNoteStatus(status: 'Draft' | 'Signed'): Promise<void> {
    await expect(this.page.getByRole('article', { name: `Clinical note, ${status.toLowerCase()}` })).toBeVisible();
  }

  async SignNote(): Promise<void> {
    await this.Button('Sign note').click();
    await this.dialog.getByRole('button', { name: 'Sign and lock' }).click();
  }

  async ExpectNoteLocked(): Promise<void> {
    const note = this.page.getByRole('article', { name: 'Clinical note, signed' });
    await expect(note).toBeVisible();
    await expect(note.getByLabel('Note text')).toHaveCount(0);
    await expect(note.getByRole('button', { name: 'Sign note' })).toHaveCount(0);
  }

  async AddAddendum(text: string, reason: string): Promise<void> {
    await this.Field('New addendum').fill(text);
    await this.Field('Reason').fill(reason);
    await this.Button('Add addendum').click();
  }

  async ExpectAddendum(text: string, reason: string): Promise<void> {
    const list = this.page.locator('.vis-addenda__list');
    await expect(list).toContainText(text);
    await expect(list).toContainText(reason);
  }

  async ExpectAddendumRequiresReason(text: string): Promise<void> {
    await this.Field('New addendum').fill(text);
    await this.Button('Add addendum').click();
    await expect(this.page.getByRole('alert').filter({ hasText: 'reason is required' })).toBeVisible();
  }

  async CompleteVisit(): Promise<void> {
    await this.Button('Complete visit').click();
    await this.dialog.getByRole('button', { name: 'Complete visit' }).click();
  }

  async ExpectCompleted(): Promise<void> {
    await expect(this.page.getByLabel('Patient banner').getByText('Completed')).toBeVisible();
    await expect(this.Button('Complete visit')).toHaveCount(0);
  }

  async ExpectCompleteError(text: string | RegExp): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: text })).toBeVisible();
  }

  /** Link of the Prescriptions / Labs tab panels. */
  async OpenLinkedModule(linkName: string): Promise<void> {
    await this.page.getByRole('link', { name: linkName }).click();
  }
}
