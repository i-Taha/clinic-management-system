import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

/** Appointment calendar (day/week) with booking dialog and row actions. */
export class AppointmentsPage extends BasePage {
  private readonly toolbar: Locator;
  private readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.toolbar = page.locator('.apt-toolbar');
    this.dialog = page.getByRole('dialog');
  }

  protected get pageName(): string {
    return 'Appointments';
  }

  async ShowDay(doctorName: string, date: string): Promise<void> {
    await this.toolbar.getByLabel('Doctor', { exact: true }).selectOption({ label: doctorName });
    await this.toolbar.getByLabel('View', { exact: true }).selectOption({ label: 'Day' });
    await this.toolbar.getByLabel('Date', { exact: true }).fill(date);
  }

  async ShowWeek(date: string): Promise<void> {
    await this.toolbar.getByLabel('View', { exact: true }).selectOption({ label: 'Week' });
    await this.toolbar.getByLabel('Date', { exact: true }).fill(date);
  }

  private Row(patientName: string): Locator {
    return this.page.getByRole('row').filter({ hasText: patientName });
  }

  async ExpectBookButtonVisible(visible: boolean): Promise<void> {
    await expect(this.Button('Book appointment')).toHaveCount(visible ? 1 : 0);
  }

  async ExpectAppointment(patientName: string, status: string): Promise<void> {
    await expect(this.Row(patientName).filter({ hasText: status }).first()).toBeVisible();
  }

  async ExpectNoAppointment(patientName: string): Promise<void> {
    await expect(this.Row(patientName)).toHaveCount(0);
  }

  async ExpectFreeSlotCount(minimum: number): Promise<void> {
    await expect.poll(async () => this.page.getByRole('row').filter({ hasText: 'Free slot' }).count()).toBeGreaterThanOrEqual(minimum);
  }

  async ExpectWeekEntry(patientName: string): Promise<void> {
    await expect(this.page.getByRole('group', { name: 'Week calendar' }).getByText(patientName).first()).toBeVisible();
  }

  async OpenBookingDialog(): Promise<void> {
    await this.Button('Book appointment').click();
    await expect(this.dialog).toBeVisible();
  }

  async PickPatientInDialog(lastName: string): Promise<void> {
    await this.dialog.getByRole('textbox', { name: 'Find patient' }).fill(lastName);
    await this.dialog.getByRole('button', { name: 'Search' }).click();
    await this.dialog.getByRole('button', { name: new RegExp(lastName) }).click();
  }

  async ChooseDoctorAndDateInDialog(doctorName: string, date: string): Promise<void> {
    await this.dialog.getByLabel('Doctor', { exact: true }).selectOption({ label: doctorName });
    await this.dialog.getByLabel('Date', { exact: true }).fill(date);
  }

  /** Slot radios carry the UTC start timestamp as value. */
  async ChooseSlotInDialog(startAtIso: string): Promise<void> {
    await this.dialog.locator(`input[name="slot"][value="${startAtIso}"]`).check();
  }

  async SetReasonInDialog(reason: string): Promise<void> {
    await this.dialog.getByLabel('Reason for visit (optional)').fill(reason);
  }

  async ConfirmBooking(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Book', exact: true }).click();
  }

  async ExpectDialogError(text: string | RegExp): Promise<void> {
    await expect(this.dialog.getByRole('alert').filter({ hasText: text })).toBeVisible();
  }

  async ExpectSlotUnavailableInDialog(startAtIso: string): Promise<void> {
    await expect(this.dialog.locator(`input[name="slot"][value="${startAtIso}"]`)).toHaveCount(0);
  }

  async CloseDialog(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(this.dialog).toBeHidden();
  }

  async RescheduleTo(patientName: string, date: string, startAtIso: string): Promise<void> {
    await this.Row(patientName).getByRole('button', { name: 'Reschedule' }).click();
    await this.dialog.getByLabel('Date', { exact: true }).fill(date);
    await this.ChooseSlotInDialog(startAtIso);
    await this.dialog.getByRole('button', { name: 'Reschedule', exact: true }).click();
  }

  async Cancel(patientName: string, reason: string): Promise<void> {
    await this.Row(patientName).getByRole('button', { name: 'Cancel' }).click();
    if (reason) await this.dialog.getByLabel('Reason for cancelling').fill(reason);
    await this.dialog.getByRole('button', { name: 'Cancel appointment' }).click();
  }

  async ExpectCancelRequiresReason(patientName: string): Promise<void> {
    await this.Row(patientName).getByRole('button', { name: 'Cancel' }).click();
    await this.dialog.getByRole('button', { name: 'Cancel appointment' }).click();
    await expect(this.dialog.getByRole('alert')).toContainText('reason');
    await this.dialog.getByRole('button', { name: 'Keep appointment' }).click();
  }

  async CheckIn(patientName: string): Promise<void> {
    await this.Row(patientName).getByRole('button', { name: 'Check in' }).click();
  }

  async ExpectRowActions(patientName: string, present: string[], absent: string[]): Promise<void> {
    for (const name of present) await expect(this.Row(patientName).getByRole('button', { name })).toHaveCount(1);
    for (const name of absent) await expect(this.Row(patientName).getByRole('button', { name })).toHaveCount(0);
  }
}
