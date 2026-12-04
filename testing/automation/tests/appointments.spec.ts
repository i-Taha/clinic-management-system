import { test, expect } from '../src/fixtures/auth-fixtures';
import { AppointmentsPage } from '../src/pages/AppointmentsPage';
import { QueuePage } from '../src/pages/QueuePage';
import { UniqueLetters } from '../src/utils/unique';

test.describe('Appointment booking @appointments @US-APT-002 @FR-APT-002', () => {
  test('TC-APT-005 the receptionist books a free slot through the calendar @smoke @regression', async ({
    clinicApi,
    data,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(0);
    const slot = clinicApi.NextSlot();
    const doctor = data.GetUser('doctor').displayName;
    await signInAs('receptionist');
    const calendar = new AppointmentsPage(page);
    await calendar.Open();
    await calendar.ShowDay(doctor, slot.date);
    await calendar.ExpectFreeSlotCount(1);
    await calendar.OpenBookingDialog();
    await calendar.PickPatientInDialog(patient.lastName);
    await calendar.ChooseSlotInDialog(slot.startAt);
    await calendar.SetReasonInDialog(data.Get<string>('appointments.valid.0.reason'));
    await calendar.ConfirmBooking();
    await calendar.ExpectToast('Appointment booked');
    await calendar.ExpectAppointment(`${patient.lastName}, ${patient.firstName}`, 'Scheduled');
  });

  test('TC-APT-005 the booking dialog requires a patient and a slot @regression @negative', async ({ data, page, signInAs }) => {
    await signInAs('receptionist');
    const calendar = new AppointmentsPage(page);
    await calendar.Open();
    await calendar.ShowDay(data.GetUser('doctor').displayName, data.ResolveDate(3));
    await calendar.OpenBookingDialog();
    await calendar.ConfirmBooking();
    await expect(page.getByRole('dialog').getByRole('alert')).toHaveCount(2);
    await calendar.CloseDialog();
  });

  test('TC-APT-013 a slot taken by someone else meanwhile is refused with a clear message and the dialog stays usable @regression @US-APT-004', async ({
    clinicApi,
    data,
    page,
    signInAs,
  }) => {
    const first = await clinicApi.CreatePatient(0);
    const second = await clinicApi.CreatePatient(1);
    const slot = clinicApi.NextSlot();
    const doctor = data.GetUser('doctor').displayName;
    await signInAs('receptionist');
    const calendar = new AppointmentsPage(page);
    await calendar.Open();
    await calendar.ShowDay(doctor, slot.date);
    await calendar.OpenBookingDialog();
    await calendar.PickPatientInDialog(second.lastName);
    await calendar.ChooseSlotInDialog(slot.startAt);
    // Another receptionist takes the slot while this dialog is open.
    await clinicApi.BookAppointment(first.id, undefined, slot);
    await calendar.ConfirmBooking();
    await calendar.ExpectDialogError(data.GetMessage('appointment.conflict'));
    await calendar.CloseDialog();
    await calendar.ExpectNoAppointment(`${second.lastName}, ${second.firstName}`);
  });

  test('TC-APT-013 a booked slot is no longer offered for a second booking @regression @US-APT-004', async ({
    clinicApi,
    data,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(2);
    const other = await clinicApi.CreatePatient(3);
    const booking = await clinicApi.BookAppointment(patient.id);
    await signInAs('receptionist');
    const calendar = new AppointmentsPage(page);
    await calendar.Open();
    await calendar.ShowDay(data.GetUser('doctor').displayName, booking.slot.date);
    await calendar.OpenBookingDialog();
    await calendar.PickPatientInDialog(other.lastName);
    await calendar.ExpectSlotUnavailableInDialog(booking.slot.startAt);
    await calendar.CloseDialog();
  });

  test('TC-APT-005 the week view lists the booked appointment @regression', async ({ clinicApi, data, page, signInAs }) => {
    const patient = await clinicApi.CreatePatient(4);
    const booking = await clinicApi.BookAppointment(patient.id);
    await signInAs('receptionist');
    const calendar = new AppointmentsPage(page);
    await calendar.Open();
    await calendar.ShowDay(data.GetUser('doctor').displayName, booking.slot.date);
    await calendar.ShowWeek(booking.slot.date);
    await calendar.ExpectWeekEntry(patient.lastName);
  });
});

test.describe('Reschedule and cancel @appointments @US-APT-003 @FR-APT-003', () => {
  test('TC-APT-009 the receptionist reschedules an appointment to another free slot @smoke @regression', async ({
    clinicApi,
    data,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(0);
    const booking = await clinicApi.BookAppointment(patient.id);
    const target = clinicApi.NextSlot();
    const doctor = data.GetUser('doctor').displayName;
    await signInAs('receptionist');
    const calendar = new AppointmentsPage(page);
    await calendar.Open();
    await calendar.ShowDay(doctor, booking.slot.date);
    await calendar.RescheduleTo(`${patient.lastName}, ${patient.firstName}`, target.date, target.startAt);
    await calendar.ExpectToast('Appointment rescheduled');
    await calendar.ShowDay(doctor, target.date);
    await calendar.ExpectAppointment(`${patient.lastName}, ${patient.firstName}`, 'Scheduled');
  });

  test('TC-APT-010 TC-APT-011 cancelling needs a reason; the appointment stays visible as Cancelled @smoke @regression', async ({
    clinicApi,
    data,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(1);
    const booking = await clinicApi.BookAppointment(patient.id);
    const name = `${patient.lastName}, ${patient.firstName}`;
    await signInAs('receptionist');
    const calendar = new AppointmentsPage(page);
    await calendar.Open();
    await calendar.ShowDay(data.GetUser('doctor').displayName, booking.slot.date);
    await calendar.ExpectCancelRequiresReason(name);
    await calendar.Cancel(name, data.Get<string>('appointments.cancelReason'));
    await calendar.ExpectToast('Appointment cancelled');
    await calendar.ExpectAppointment(name, 'Cancelled');
    await calendar.ExpectRowActions(name, [], ['Cancel', 'Reschedule', 'Check in']);
  });

  test('TC-APT-005 the doctor sees the calendar read-only (no booking, no row actions) @regression @rbac', async ({
    clinicApi,
    data,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(2);
    const booking = await clinicApi.BookAppointment(patient.id);
    await signInAs('doctor');
    const calendar = new AppointmentsPage(page);
    await calendar.Open();
    await calendar.ShowDay(data.GetUser('doctor').displayName, booking.slot.date);
    await calendar.ExpectAppointment(`${patient.lastName}, ${patient.firstName}`, 'Scheduled');
    await calendar.ExpectBookButtonVisible(false);
    await calendar.ExpectRowActions(`${patient.lastName}, ${patient.firstName}`, [], ['Cancel', 'Reschedule', 'Check in', 'No-show']);
  });
});

test.describe('Check-in and daily queue @appointments @US-APT-005 @FR-APT-005', () => {
  test('TC-APT-017 the receptionist registers a walk-in who appears in the waiting column with a queue number @smoke @regression', async ({
    clinicApi,
    data,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(3);
    await signInAs('receptionist');
    const queue = new QueuePage(page);
    await queue.Open();
    await queue.RegisterWalkIn(patient.lastName, data.GetUser('doctor').displayName, data.Get<string>('appointments.valid.1.reason'));
    await queue.ExpectToast(/Walk-in registered, queue number \d+/);
    await queue.ExpectWaiting(`${patient.lastName}, ${patient.firstName}`);
    await queue.ExpectQueueNumberFor(patient.lastName);
  });

  test('TC-APT-016 a scheduled appointment of today is checked in from the calendar and moves to the queue @regression', async ({
    clinicApi,
    data,
    page,
    signInAs,
  }) => {
    const slot = await clinicApi.FindFreeSlotToday();
    test.skip(slot === null, 'No bookable slot is left today (weekend, or after clinic hours): check-in needs an appointment of the current day');
    if (!slot) return;
    const patient = await clinicApi.CreatePatient(4);
    await clinicApi.BookAppointment(patient.id, undefined, slot);
    const name = `${patient.lastName}, ${patient.firstName}`;
    await signInAs('receptionist');
    const calendar = new AppointmentsPage(page);
    await calendar.Open();
    await calendar.ShowDay(data.GetUser('doctor').displayName, slot.date);
    await calendar.CheckIn(name);
    await calendar.ExpectToast('Patient checked in');
    await calendar.ExpectAppointment(name, 'Checked-in');
    const queue = new QueuePage(page);
    await queue.Open();
    await queue.ExpectQueueNumberFor(patient.lastName);
  });

  test('TC-APT-017 a nurse can register walk-ins but the doctor cannot manage the queue @regression @rbac', async ({ page, signInAs }) => {
    const nurse = await signInAs('nurse');
    const queue = new QueuePage(page);
    await queue.Open();
    await queue.ExpectRegisterWalkInVisible(true);
    await nurse.SignOut();
    await signInAs('doctor');
    await queue.Open();
    await queue.ExpectRegisterWalkInVisible(false);
  });

  test('TC-APT-014 a walk-in registered twice for the same patient is refused (no double booking) @regression @negative', async ({
    clinicApi,
    data,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(0);
    await signInAs('receptionist');
    const queue = new QueuePage(page);
    await queue.Open();
    const doctor = data.GetUser('doctor').displayName;
    await queue.RegisterWalkIn(patient.lastName, doctor, UniqueLetters(4));
    await queue.ExpectToast(/Walk-in registered/);
    await queue.RegisterWalkIn(patient.lastName, doctor, UniqueLetters(4));
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  });
});

test.describe('Doctor schedules @appointments @US-APT-001', () => {
  test('TC-APT-001 the admin opens the doctor schedule editor and sees the weekly hours @regression', async ({ asAdmin, page, data }) => {
    void asAdmin;
    await page.goto('/appointments/schedules');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByLabel('Doctor').first()).toContainText(data.GetUser('doctor').displayName);
  });
});
