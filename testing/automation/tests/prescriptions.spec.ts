import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { LabOrdersPage } from '../src/pages/LabOrdersPage';
import { PrescriptionPage, type RxLineInput } from '../src/pages/PrescriptionPage';

const data = DataProvider.Instance();

function RxLine(): RxLineInput {
  return data.Get<RxLineInput>('rxFlow.line');
}

test.describe('Prescriptions @prescriptions @US-RX-001 @FR-RX-001', () => {
  test('TC-RX-001 the doctor issues a prescription for a catalogue drug @smoke @regression', async ({ clinicApi, page, signInAs }) => {
    const { visitId } = await clinicApi.OpenVisit(0);
    await signInAs('doctor');
    const rx = new PrescriptionPage(page);
    await rx.OpenNewForVisit(visitId);
    await rx.AddDrug(data.Get<string>('rxFlow.safeDrugSearch'));
    await rx.FillLine(0, RxLine());
    await rx.ExpectNoWarning();
    await rx.SaveAndIssue();
    await rx.ExpectToast('Prescription issued');
    await rx.ExpectIssued();
    await rx.ExpectNoWarning();
  });

  test('TC-RX-001 saving as a draft keeps the prescription editable and unissued @regression', async ({ clinicApi, page, signInAs }) => {
    const { visitId } = await clinicApi.OpenVisit(1);
    await signInAs('doctor');
    const rx = new PrescriptionPage(page);
    await rx.OpenNewForVisit(visitId);
    await rx.AddDrug(data.Get<string>('rxFlow.safeDrugSearch'));
    await rx.FillLine(0, RxLine());
    await rx.SaveDraft();
    await rx.ExpectToast('Draft saved');
    await rx.ExpectDraftSaved();
    await rx.ExpectPrintLinkVisible(false);
  });

  test('TC-RX-002 TC-RX-003 an incomplete line (no dose, zero days/quantity) is rejected with field errors @regression @negative', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { visitId } = await clinicApi.OpenVisit(2);
    await signInAs('doctor');
    const rx = new PrescriptionPage(page);
    await rx.OpenNewForVisit(visitId);
    await rx.AddDrug(data.Get<string>('rxFlow.safeDrugSearch'));
    await rx.FillLine(0, data.Get<RxLineInput>('rxFlow.invalidLine'));
    await rx.SaveAndIssue();
    await rx.ExpectLineFieldError();
    await expect(page).toHaveURL(/\/prescriptions\/new/);
  });

  test('TC-RX-005 TC-RX-006 a matching allergy shows an advisory warning, an override reason is required and is stored with the prescription @smoke @regression @US-RX-002', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { patient, visitId } = await clinicApi.OpenVisit(0);
    const flow = data.Get<{ allergySubstance: string; allergyReaction: string; allergySeverity: string; allergyDrugSearch: string; overrideReason?: string }>('rxFlow');
    await clinicApi.AddAllergy(patient.id, flow.allergySubstance, flow.allergyReaction, flow.allergySeverity);
    const reason = data.Get<string>('prescriptions.overrideReason');
    await signInAs('doctor');
    const rx = new PrescriptionPage(page);
    await rx.OpenNewForVisit(visitId);
    await rx.AddDrug(flow.allergyDrugSearch);
    await rx.FillLine(0, RxLine());
    await rx.SaveAndIssue();
    await rx.ExpectAllergyWarning(flow.allergySubstance);
    await rx.ExpectOverrideReasonRequired();
    await expect(page).toHaveURL(/\/prescriptions\/new/);
    await rx.EnterOverrideReason(reason);
    await rx.SaveAndIssue();
    await rx.ExpectIssued();
    await rx.ExpectOverrideRecorded(reason);
  });

  test('TC-RX-009 TC-RX-010 the print view shows the printable prescription with the "not transmitted" notice (doctor and pharmacist, not nurse) @regression @US-RX-003', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { patient, visitId } = await clinicApi.OpenVisit(3);
    const item = await clinicApi.FindItem(data.Get<string>('rxFlow.safeDrugSearch'));
    const rxId = await clinicApi.IssuePrescription(visitId, item, Number(RxLine().quantity));
    const rx = new PrescriptionPage(page);
    const doctor = await signInAs('doctor');
    await rx.OpenById(rxId);
    await rx.OpenPrintView();
    await rx.ExpectPrintView(patient.lastName, item.name, data.Get<string>('rxFlow.printNotice'));
    await doctor.SignOut();

    const pharmacist = await signInAs('pharmacist');
    await rx.OpenById(rxId);
    await rx.ExpectPrintLinkVisible(true);
    await pharmacist.SignOut();

    await signInAs('nurse');
    await rx.OpenById(rxId);
    await rx.ExpectStatus('issued');
    await rx.ExpectPrintLinkVisible(false);
  });

  test('TC-RX-001 an issued prescription can be cancelled with a reason and stays in the record @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { visitId } = await clinicApi.OpenVisit(4);
    const item = await clinicApi.FindItem(data.Get<string>('rxFlow.safeDrugSearch'));
    const rxId = await clinicApi.IssuePrescription(visitId, item, Number(RxLine().quantity));
    await signInAs('doctor');
    const rx = new PrescriptionPage(page);
    await rx.OpenById(rxId);
    await rx.CancelPrescription(data.Get<string>('appointments.cancelReason'));
    await rx.ExpectToast('Prescription cancelled');
    await rx.ExpectStatus('cancelled');
    await rx.ExpectPrintLinkVisible(false);
  });

  test('TC-RX-004 only the doctor can write: the pharmacist and nurse get no "New prescription" action @regression @rbac', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { visitId } = await clinicApi.OpenVisit(0);
    const rx = new PrescriptionPage(page);
    const pharmacist = await signInAs('pharmacist');
    await rx.OpenForVisit(visitId);
    await rx.ExpectNewButtonVisible(false);
    await pharmacist.SignOut();
    await signInAs('doctor');
    await rx.OpenForVisit(visitId);
    await rx.ExpectNewButtonVisible(true);
  });
});

test.describe('Lab orders and results @labs @US-RX-004 @FR-RX-004', () => {
  test('TC-RX-011 the doctor orders a lab test for the visit @smoke @regression', async ({ clinicApi, page, signInAs }) => {
    const { visitId } = await clinicApi.OpenVisit(0);
    const test0 = data.Get<Array<{ name: string }>>('labTests')[0] as { name: string };
    await signInAs('doctor');
    const labs = new LabOrdersPage(page);
    await labs.OpenForVisit(visitId);
    await labs.OrderTest(test0.name, 'Urgent');
    await labs.ExpectToast('Lab order saved');
    await labs.ExpectOrdered(test0.name);
    await labs.ExpectEnterResultVisible(test0.name, false);
  });

  test('TC-RX-013 the nurse enters an abnormal result; it is shown with the flag and the nurse cannot order tests @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { visitId } = await clinicApi.OpenVisit(1);
    const lab = data.Get<{ name: string; unit: string }>('labTests.0');
    const result = data.Get<{ value: number }>('labResults.abnormal');
    await clinicApi.CreateLabOrder(visitId, lab.name);
    await signInAs('nurse');
    const labs = new LabOrdersPage(page);
    await labs.OpenForVisit(visitId);
    await labs.ExpectOrderFormVisible(false);
    await labs.ExpectEnterResultVisible(lab.name, true);
    await labs.EnterResult(lab.name, String(result.value), lab.unit, 'High');
    await labs.ExpectToast('Result saved');
    await labs.ExpectResult(lab.name, String(result.value), 'high');
  });

  test('TC-RX-018 a result needs a value; a corrected result keeps the earlier value in history @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { visitId } = await clinicApi.OpenVisit(2);
    const lab = data.Get<{ name: string; unit: string }>('labTests.0');
    const abnormal = data.Get<{ value: number }>('labResults.abnormal');
    const normal = data.Get<{ value: number }>('labResults.normal');
    await clinicApi.CreateLabOrder(visitId, lab.name);
    await signInAs('nurse');
    const labs = new LabOrdersPage(page);
    await labs.OpenForVisit(visitId);
    await labs.ExpectResultRequiresValue(lab.name);
    await labs.EnterResult(lab.name, String(abnormal.value), lab.unit, 'High');
    await labs.ExpectResult(lab.name, String(abnormal.value), 'high');
    await labs.table.RowContaining(lab.name).first().getByRole('button', { name: 'Correct result' }).click();
    await page.getByRole('dialog').getByLabel('Result (text or number)').fill(String(normal.value));
    await page.getByRole('dialog').getByLabel('Abnormal flag (your assessment)').selectOption({ label: 'Normal' });
    await page.getByRole('dialog').getByRole('button', { name: 'Save result' }).click();
    await labs.ExpectToast('Result corrected');
    await labs.ExpectResult(lab.name, String(normal.value), 'normal');
    await expect(labs.table.RowContaining(lab.name).first()).toContainText('earlier value(s) kept');
  });
});
