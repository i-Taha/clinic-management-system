import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { VisitsPage } from '../src/pages/VisitsPage';
import { VisitWorkspacePage } from '../src/pages/VisitWorkspacePage';

const data = DataProvider.Instance();

interface VitalBoundary {
  label: string;
  temperatureC?: number;
  pulseBpm?: number;
  spo2Percent?: number;
  expectValid: boolean;
}

const BOUNDARY_FIELDS: Array<{ key: 'temperatureC' | 'pulseBpm' | 'spo2Percent'; field: string }> = [
  { key: 'temperatureC', field: 'Temperature' },
  { key: 'pulseBpm', field: 'Heart rate' },
  { key: 'spo2Percent', field: 'Oxygen saturation' },
];

test.describe('Start a visit and record vitals @visits @US-VIS-001 @FR-VIS-001', () => {
  test('TC-VIS-001 the doctor starts a walk-in visit, the banner shows patient and allergies @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(0);
    const allergy = data.Get<{ allergySubstance: string; allergyReaction: string; allergySeverity: string }>('rxFlow');
    await clinicApi.AddAllergy(patient.id, allergy.allergySubstance, allergy.allergyReaction, allergy.allergySeverity);
    await signInAs('doctor');
    const visits = new VisitsPage(page);
    await visits.Open();
    await visits.StartWalkInVisit(patient.id, data.GetUser('doctor').displayName);
    await visits.ExpectToast('Visit started');
    const workspace = new VisitWorkspacePage(page);
    await workspace.ExpectPatientBanner(`${patient.lastName}, ${patient.firstName}`);
    await workspace.ExpectAllergyOnBanner(allergy.allergySubstance);
    await visits.Open();
    await visits.ExpectOpenVisit(`${patient.lastName}, ${patient.firstName}`);
  });

  test('TC-VIS-001 the nurse records vitals and they appear in the history table @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { visitId } = await clinicApi.OpenVisit(1);
    await signInAs('nurse');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    await workspace.RecordVitals(data.Get<Record<string, string>>('visitFlow.vitals'));
    await workspace.ExpectToast('Vitals recorded');
    await workspace.ExpectVitalsRecorded('36.8');
    await workspace.ExpectVitalsRecorded('120');
  });

  test('TC-VIS-003 an implausible or non-numeric vital is rejected @regression @negative', async ({ clinicApi, page, signInAs }) => {
    const { visitId } = await clinicApi.OpenVisit(2);
    await signInAs('nurse');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    await workspace.RecordVitals(data.Get<Record<string, string>>('visitFlow.vitalsInvalid'));
    await workspace.ExpectVitalsError();
    await workspace.RecordVitals({ 'Heart rate': 'fast' });
    await workspace.ExpectVitalsError();
  });

  const boundaries = data.Get<VitalBoundary[]>('visits.vitals.boundary');
  for (const boundary of boundaries) {
    const mapping = BOUNDARY_FIELDS.find((entry) => boundary[entry.key] !== undefined);
    if (!mapping) continue;
    test(`TC-VIS-002 vital boundary ${boundary.label} is ${boundary.expectValid ? 'accepted' : 'refused'} @regression @boundary`, async ({
      clinicApi,
      page,
      signInAs,
    }) => {
      const { visitId } = await clinicApi.OpenVisit(0);
      await signInAs('nurse');
      const workspace = new VisitWorkspacePage(page);
      await workspace.OpenById(visitId);
      await workspace.RecordVitals({ [mapping.field]: String(boundary[mapping.key]) });
      if (boundary.expectValid) {
        await workspace.ExpectToast('Vitals recorded');
      } else {
        await workspace.ExpectVitalsError();
        await expect(page.locator('.cms-toast-region').getByText('Vitals recorded')).toHaveCount(0);
      }
    });
  }
});

test.describe('Diagnosis, notes and completion @visits @US-VIS-002 @US-VIS-003 @FR-VIS-002', () => {
  test('TC-VIS-005 the doctor saves the history and exam and adds an ICD-10 diagnosis @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(0);
    const visitId = await clinicApi.StartVisit(patient.id);
    const notes = data.Get<{ chiefComplaint: string; plan: string }>('visits.notes.valid');
    const flow = data.Get<{ followUpDaysFromToday: number; icd10Query: string }>('visitFlow');
    const icd = data.Get<Array<{ code: string }>>('icd10');
    await signInAs('doctor');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    await workspace.OpenTab('History & Exam');
    await workspace.FillExam(notes.chiefComplaint, notes.plan, data.ResolveDate(flow.followUpDaysFromToday));
    await workspace.ExpectToast('Visit details saved');
    await workspace.OpenTab('Diagnosis');
    await workspace.AddDiagnosisByCode(flow.icd10Query, (icd[0] as { code: string }).code);
    await workspace.ExpectToast('Diagnosis added');
    await workspace.ExpectDiagnosis((icd[0] as { code: string }).code);
  });

  test('TC-VIS-005 a visit cannot be completed without a diagnosis @regression @negative', async ({ clinicApi, page, signInAs }) => {
    const patient = await clinicApi.CreatePatient(1);
    const visitId = await clinicApi.StartVisit(patient.id);
    await signInAs('doctor');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    await workspace.CompleteVisit();
    await workspace.ExpectCompleteError(/at least one diagnosis/i);
  });

  test('TC-VIS-008 TC-VIS-011 TC-VIS-014 TC-VIS-015 sign a note: it locks, cannot be edited, and a dated addendum with a reason can be added @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { visitId } = await clinicApi.OpenVisit(0);
    const note = data.Get<{ assessment: string }>('visits.notes.valid');
    const addendum = data.Get<{ text: string }>('visits.notes.addendum');
    const reason = data.Get<string>('visitFlow.addendumReason');
    await signInAs('doctor');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    await workspace.OpenTab('Notes');
    await workspace.CreateDraftNote(note.assessment);
    await workspace.ExpectToast('Draft saved');
    await workspace.ExpectNoteStatus('Draft');
    await workspace.SignNote();
    await workspace.ExpectToast('Note signed and locked');
    await workspace.ExpectNoteStatus('Signed');
    await workspace.ExpectNoteLocked();
    await workspace.ExpectAddendumRequiresReason(addendum.text);
    await workspace.AddAddendum(addendum.text, reason);
    await workspace.ExpectToast('Addendum added');
    await workspace.ExpectAddendum(addendum.text, reason);
  });

  test('TC-VIS-012 the API refuses to edit a signed note (409 NOTE_LOCKED) @regression @sec', async ({ clinicApi }) => {
    const { visitId } = await clinicApi.OpenVisit(1);
    const note = data.Get<{ assessment: string }>('visits.notes.valid');
    const noteId = await clinicApi.CreateNote(visitId, note.assessment);
    await clinicApi.SignNote(noteId);
    const doctor = await clinicApi.As('doctor');
    const result = await doctor.Patch(`/notes/${noteId}`, { body: `${note.assessment} changed` });
    expect(result.status).toBe(409);
    expect(result.errorCode).toBe('NOTE_LOCKED');
  });

  test('TC-VIS-020 signing is blocked while the chief complaint is missing @regression @negative', async ({ clinicApi, page, signInAs }) => {
    const patient = await clinicApi.CreatePatient(2);
    const visitId = await clinicApi.StartVisit(patient.id);
    const note = data.Get<{ assessment: string }>('visits.notes.valid');
    await signInAs('doctor');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    await workspace.OpenTab('Notes');
    await workspace.CreateDraftNote(note.assessment);
    await workspace.ExpectNoteStatus('Draft');
    await workspace.SignNote();
    await workspace.ExpectCompleteError(data.Get<string>('visitFlow.incompleteNoteMessage'));
    await workspace.ExpectNoteStatus('Draft');
  });

  test('TC-VIS-020 BUG-006 the sign-note error names the missing chief complaint (actionable message) @regression @negative', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const patient = await clinicApi.CreatePatient(3);
    const visitId = await clinicApi.StartVisit(patient.id);
    const note = data.Get<{ assessment: string }>('visits.notes.valid');
    await signInAs('doctor');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    await workspace.OpenTab('Notes');
    await workspace.CreateDraftNote(note.assessment);
    await workspace.SignNote();
    await workspace.ExpectCompleteError(data.Get<string>('visitFlow.incompleteNoteDetail'));
  });

  test('TC-VIS-012 completing a visit locks vitals, exam and diagnoses @smoke @regression', async ({ clinicApi, page, signInAs }) => {
    const { visitId } = await clinicApi.OpenVisit(3);
    await signInAs('doctor');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    await workspace.CompleteVisit();
    await workspace.ExpectToast('Visit completed');
    await workspace.ExpectCompleted();
    await workspace.OpenTab('Vitals');
    await workspace.ExpectVitalsFormVisible(false);
    await workspace.OpenTab('History & Exam');
    await workspace.ExpectExamEditable(false);
  });

  test('TC-VIS-013 TC-VIS-019 the nurse can record vitals but cannot edit the exam, sign notes or complete the visit @regression @rbac', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { visitId } = await clinicApi.OpenVisit(4);
    await signInAs('nurse');
    const workspace = new VisitWorkspacePage(page);
    await workspace.OpenById(visitId);
    await workspace.ExpectVitalsFormVisible(true);
    await workspace.OpenTab('History & Exam');
    await workspace.ExpectExamEditable(false);
    await workspace.OpenTab('Diagnosis');
    await expect(page.getByRole('button', { name: 'Search' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Complete visit' })).toHaveCount(0);
  });

  test('TC-VIS-018 the receptionist has no access to visits @regression @rbac', async ({ asReceptionist, page, data: testData }) => {
    await asReceptionist.OpenRoute(testData.GetPagePath('Visits'));
    await asReceptionist.ExpectAccessRestricted();
    await expect(page.getByRole('form', { name: 'Start a visit' })).toHaveCount(0);
  });
});
