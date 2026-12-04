import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

/** Daily queue board and walk-in registration. */
export class QueuePage extends BasePage {
  private readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.dialog = page.getByRole('dialog');
  }

  protected get pageName(): string {
    return 'Queue';
  }

  private Column(name: 'Waiting' | 'In consultation' | 'Expected today'): Locator {
    return this.page.getByRole('region', { name });
  }

  async RegisterWalkIn(lastName: string, doctorName: string, reason: string): Promise<void> {
    await this.Button('Register walk-in').click();
    await this.dialog.getByRole('textbox', { name: 'Find patient' }).fill(lastName);
    await this.dialog.getByRole('button', { name: 'Search' }).click();
    await this.dialog.getByRole('button', { name: new RegExp(lastName) }).click();
    await this.dialog.getByLabel('Doctor', { exact: true }).selectOption({ label: doctorName });
    await this.dialog.getByLabel('Reason for visit (optional)').fill(reason);
    await this.dialog.getByRole('button', { name: 'Add to queue' }).click();
  }

  async ExpectWaiting(patientName: string): Promise<void> {
    await expect(this.Column('Waiting').getByText(patientName)).toBeVisible();
    await expect(this.Column('Waiting').getByText('(walk-in)').first()).toBeVisible();
  }

  async ExpectQueueNumberFor(patientName: string): Promise<void> {
    const entry = this.Column('Waiting').getByRole('listitem').filter({ hasText: patientName });
    await expect(entry.getByLabel(/Queue number \d+/)).toBeVisible();
  }

  async ExpectExpectedToday(patientName: string): Promise<void> {
    await expect(this.Column('Expected today').getByText(patientName)).toBeVisible();
  }

  async CheckInFromExpected(patientName: string): Promise<void> {
    await this.Column('Expected today').getByRole('listitem').filter({ hasText: patientName }).getByRole('button', { name: 'Check in' }).click();
  }

  async ExpectRegisterWalkInVisible(visible: boolean): Promise<void> {
    await expect(this.Button('Register walk-in')).toHaveCount(visible ? 1 : 0);
  }

  /** The entry appears without a reload (the board polls) within the given time. */
  async ExpectWaitingWithin(patientName: string, timeoutMs: number): Promise<void> {
    await expect(this.page.getByText(patientName).first()).toBeVisible({ timeout: timeoutMs });
  }
}
