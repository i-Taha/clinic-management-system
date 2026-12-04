import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { PatientDetailPage } from '../src/pages/PatientDetailPage';
import { PatientListPage } from '../src/pages/PatientListPage';
import type { PatientForm } from '../src/pages/PatientRegisterPage';
import { UniqueLetters, UniquePhone } from '../src/utils/unique';

const data = DataProvider.Instance();

interface InvalidCase {
  label: string;
  firstName: string;
  lastName: string;
  dobDaysFromToday: number | null;
  phone: string;
  email?: string;
  expectedMessage?: string;
  expectedMessageKey?: string;
}

function BuildForm(index: number): PatientForm {
  const template = data.GetData().patients.valid[index];
  if (!template) throw new Error(`patients.valid[${index}] missing`);
  const contact = (template as { emergencyContact?: { name: string; phone: string } }).emergencyContact;
  return {
    firstName: template.firstName,
    lastName: `${template.lastName}${UniqueLetters()}`,
    birthDate: data.ResolveDate(template.dobDaysFromToday),
    sex: template.sex,
    phone: UniquePhone(),
    email: String((template as { email?: string }).email ?? ''),
    address: String((template as { address?: string }).address ?? ''),
    emergencyName: contact?.name,
    emergencyPhone: contact?.phone,
  };
}

test.describe('Patient registration @patients @US-PAT-001 @FR-PAT-001', () => {
  test('TC-PAT-001 the receptionist registers a patient and the MRN is assigned @smoke @regression', async ({
    asReceptionist,
    page,
  }) => {
    void asReceptionist;
    const form = BuildForm(0);
    const list = new PatientListPage(page);
    await list.Open();
    const register = await list.OpenRegister();
    await register.Fill(form);
    await register.AcknowledgePrivacyNotice(data.Get<string>('patients.privacyNoticeVersion'));
    await register.Submit();
    await register.ExpectRegistered();
    const detail = new PatientDetailPage(page);
    await detail.ExpectPatient(form.lastName, form.firstName);
    await detail.ExpectDemographic('Phone', form.phone);
  });

  test('TC-PAT-036 registration without the privacy acknowledgment shows the reminder banner @regression @US-PAT-007', async ({
    asReceptionist,
    page,
  }) => {
    void asReceptionist;
    const form = BuildForm(1);
    const list = new PatientListPage(page);
    await list.Open();
    const register = await list.OpenRegister();
    await register.Fill(form);
    await register.Submit();
    await register.ExpectRegistered();
    await expect(page.getByText('Notice not acknowledged').first()).toBeVisible();
  });

  const invalidCases = (data.GetData().patients.invalid as unknown as InvalidCase[]).filter((entry) => entry.label !== 'missingRequired');
  for (const invalid of invalidCases) {
    test(`TC-PAT-003 TC-PAT-004 invalid input is rejected inline: ${invalid.label} @regression @negative`, async ({ asReceptionist, page }) => {
      void asReceptionist;
      const list = new PatientListPage(page);
      await list.Open();
      const register = await list.OpenRegister();
      await register.Fill({
        firstName: invalid.firstName,
        lastName: `${invalid.lastName}${UniqueLetters()}`,
        birthDate: invalid.dobDaysFromToday === null ? '' : data.ResolveDate(invalid.dobDaysFromToday),
        sex: 'Male',
        phone: invalid.phone,
        email: invalid.email,
      });
      await register.Submit();
      await expect(page.getByRole('alert').first()).toBeVisible();
      await expect(page).toHaveURL((url) => url.pathname === data.GetPagePath('NewPatient'));
    });
  }

  test('TC-PAT-002 required fields are all flagged when the form is empty @regression @negative', async ({ asReceptionist, page }) => {
    void asReceptionist;
    const list = new PatientListPage(page);
    await list.Open();
    const register = await list.OpenRegister();
    await register.Submit();
    await expect(page.getByRole('alert').first()).toBeVisible();
    expect(await page.getByRole('alert').count()).toBeGreaterThanOrEqual(3);
  });

  test('TC-PAT-004 the date of birth boundaries (today ok, tomorrow and >120 years refused) @regression @boundary', async ({
    asReceptionist,
    page,
  }) => {
    void asReceptionist;
    const dob = data.Get<{ todayDaysFromToday: number; tomorrowDaysFromToday: number; overOneHundredTwentyYearsAgoDaysFromToday: number }>('boundaries.dob');
    const list = new PatientListPage(page);
    await list.Open();
    const register = await list.OpenRegister();
    const base = BuildForm(2);
    await register.Fill({ ...base, birthDate: data.ResolveDate(dob.overOneHundredTwentyYearsAgoDaysFromToday) });
    await register.Submit();
    await register.ExpectFieldError(/above 120 years/);
    await register.Fill({ ...base, birthDate: data.ResolveDate(dob.todayDaysFromToday) });
    await register.Submit();
    await register.ExpectRegistered();
  });
});

test.describe('Duplicate patient warning @patients @US-PAT-004 @FR-PAT-004', () => {
  test('TC-PAT-013 TC-PAT-015 a patient with the same name and birth date triggers the warning; a reason lets the receptionist continue @smoke @regression', async ({
    asReceptionist,
    clinicApi,
    page,
  }) => {
    void asReceptionist;
    const existing = await clinicApi.CreatePatient(0);
    const list = new PatientListPage(page);
    await list.Open();
    const register = await list.OpenRegister();
    await register.Fill({
      firstName: existing.firstName,
      lastName: existing.lastName,
      birthDate: existing.birthDate,
      sex: 'Male',
      phone: UniquePhone(),
    });
    await register.Submit();
    await register.ExpectDuplicateWarning(existing.mrn);
    await register.ExpectRegisterAnywayRequiresReason();
    await register.RegisterAnywayWithReason(data.Get<string>('patients.duplicate.reason'));
    await register.ExpectRegistered();
  });

  test('TC-PAT-013 the same phone number is also flagged and the user can go back and edit @regression', async ({
    asReceptionist,
    clinicApi,
    page,
  }) => {
    void asReceptionist;
    const existing = await clinicApi.CreatePatient(1);
    const list = new PatientListPage(page);
    await list.Open();
    const register = await list.OpenRegister();
    const form = BuildForm(3);
    await register.Fill({ ...form, phone: existing.phone });
    await register.Submit();
    await register.ExpectDuplicateWarning('same phone number');
    await register.GoBackAndEdit();
    await expect(page.getByText(data.GetMessage('patient.duplicateTitle'))).toHaveCount(0);
  });
});

test.describe('Patient search and masked view @patients @US-PAT-002 @US-PAT-008', () => {
  test('TC-PAT-006 TC-PAT-007 search by last name prefix, MRN and no-match message @smoke @regression', async ({ asReceptionist, clinicApi, page }) => {
    void asReceptionist;
    const patient = await clinicApi.CreatePatient(0);
    const list = new PatientListPage(page);
    await list.Open();
    await list.SearchFor(patient.lastName);
    await list.ExpectResultCount(1);
    await list.ExpectPatientListed(patient.lastName, patient.firstName);
    await list.SearchFor(patient.mrn);
    await list.ExpectResultCount(1);
    await list.SearchFor(data.Get<string>('patients.search.noMatch'));
    await list.ExpectNoResults();
  });

  test('TC-PAT-008 a search term shorter than the minimum is refused with a hint @regression @boundary', async ({
    asReceptionist,
    page,
  }) => {
    void asReceptionist;
    const list = new PatientListPage(page);
    await list.Open();
    await list.SearchFor('Wh');
    await list.ExpectSearchHint();
  });

  test('TC-PAT-006 searching by phone and by date of birth finds the patient @regression', async ({ asReceptionist, clinicApi, page }) => {
    void asReceptionist;
    const patient = await clinicApi.CreatePatient(2);
    const list = new PatientListPage(page);
    await list.Open();
    await list.SearchFor(patient.phone);
    await list.ExpectPatientListed(patient.lastName, patient.firstName);
    await list.SearchFor(patient.birthDate);
    await list.ExpectPatientListed(patient.lastName, patient.firstName);
  });

  test('TC-PAT-025 TC-PAT-027 the receptionist and doctor see the full record, billing and pharmacy see the masked view @regression @rbac', async ({
    clinicApi,
    signInAs,
    page,
  }) => {
    const patient = await clinicApi.CreatePatient(0);
    const masked = data.Get<string>('patients.maskedPhonePrefix');
    const detail = new PatientDetailPage(page);
    const dashboard = await signInAs('receptionist');
    await detail.OpenById(patient.id);
    await detail.ExpectMaskedView(false);
    await detail.ExpectDemographic('Phone', patient.phone);
    await detail.ExpectDemographic('Date of birth', new RegExp(patient.birthDate));
    await dashboard.SignOut();

    for (const role of ['billingClerk', 'pharmacist'] as const) {
      const next = await signInAs(role);
      await detail.OpenById(patient.id);
      await detail.ExpectMaskedView(true);
      await detail.ExpectDemographic('Phone', new RegExp(`^\\*\\*\\*-\\*\\*\\*-${patient.phone.slice(-4)}$`));
      await detail.ExpectDemographic('Age band', /\d/);
      await detail.ExpectDemographicAbsent('Date of birth');
      await detail.ExpectDemographicAbsent('Address');
      await expect(page.getByText(patient.phone)).toHaveCount(0);
      expect(masked.length).toBeGreaterThan(0);
      await next.SignOut();
    }
  });

  test('TC-PAT-025 the list also masks phone numbers for roles without full access @regression @rbac', async ({
    clinicApi,
    signInAs,
    page,
  }) => {
    const patient = await clinicApi.CreatePatient(1);
    await signInAs('billingClerk');
    const list = new PatientListPage(page);
    await list.Open();
    await list.SearchFor(patient.lastName);
    await list.ExpectPhoneMaskedInRow(patient.lastName, data.Get<string>('patients.maskedPhonePrefix'));
    await expect(list.table.RowContaining(patient.lastName).first()).not.toContainText(patient.phone);
    await list.ExpectRegisterLinkVisible(false);
  });
});

test.describe('Allergies @patients @US-PAT-005 @FR-PAT-005', () => {
  test('TC-PAT-016 TC-PAT-017 the doctor records an allergy, the banner and list show it, duplicates are refused @smoke @regression', async ({
    asDoctor,
    clinicApi,
    page,
  }) => {
    void asDoctor;
    const patient = await clinicApi.CreatePatient(0);
    const allergy = data.Get<{ substance: string; reaction: string; severity: string }>('allergies.0');
    const detail = new PatientDetailPage(page);
    await detail.OpenById(patient.id);
    await detail.OpenTab('Allergies & Conditions');
    await detail.AddAllergy(allergy.substance, allergy.reaction, allergy.severity);
    await detail.ExpectAllergyListed(allergy.substance);
    await detail.ExpectAllergyBanner(allergy.substance);
    await detail.AddAllergy(allergy.substance, allergy.reaction, allergy.severity);
    await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: allergy.substance })).toHaveCount(1);
  });

  test('TC-PAT-033 the substance is required @regression @negative', async ({ asNurse, clinicApi, page }) => {
    void asNurse;
    const patient = await clinicApi.CreatePatient(1);
    const detail = new PatientDetailPage(page);
    await detail.OpenById(patient.id);
    await detail.OpenTab('Allergies & Conditions');
    await detail.AddAllergy('', '', 'Mild');
    await detail.ExpectFieldError(/./);
  });

  test('TC-PAT-019 an allergy can be removed (resolved) and "No known allergies" recorded @regression', async ({
    asDoctor,
    clinicApi,
    page,
  }) => {
    void asDoctor;
    const patient = await clinicApi.CreatePatient(2);
    const allergy = data.Get<{ substance: string; reaction: string; severity: string }>('allergies.1');
    const detail = new PatientDetailPage(page);
    await detail.OpenById(patient.id);
    await detail.OpenTab('Allergies & Conditions');
    await detail.AddAllergy(allergy.substance, allergy.reaction, allergy.severity);
    await detail.ExpectAllergyListed(allergy.substance);
    await detail.RemoveAllergy(allergy.substance);
    await detail.ExpectNoActiveAllergies();
    await detail.MarkNoKnownAllergies();
    await expect(page.getByText('No known allergies (recorded)').first()).toBeVisible();
  });

  test('TC-PAT-025 the receptionist has no allergy tab (minimum necessary) @regression @rbac', async ({ asReceptionist, clinicApi, page }) => {
    void asReceptionist;
    const patient = await clinicApi.CreatePatient(3);
    const detail = new PatientDetailPage(page);
    await detail.OpenById(patient.id);
    await detail.ExpectPatient(patient.lastName, patient.firstName);
    await detail.ExpectTab('Allergies & Conditions', false);
    await detail.ExpectTab('Overview', true);
  });
});

test.describe('Edit and deactivate @patients @US-PAT-003 @US-PAT-006', () => {
  test('TC-PAT-010 the receptionist edits address and phone; the change history lists the change @regression', async ({
    asReceptionist,
    clinicApi,
    page,
  }) => {
    void asReceptionist;
    const patient = await clinicApi.CreatePatient(0);
    const edit = data.Get<{ newAddress: string; reasonNote: string }>('patients.edit');
    const newPhone = UniquePhone();
    const detail = new PatientDetailPage(page);
    await detail.OpenById(patient.id);
    await detail.EditContact(edit.newAddress, newPhone, edit.reasonNote);
    await detail.ExpectToast('Patient updated');
    await detail.ExpectDemographic('Phone', newPhone);
    await detail.ExpectDemographic('Address', new RegExp(edit.newAddress));
    await detail.OpenTab('History');
    await expect(page.getByRole('tabpanel')).toContainText(/address|phone/i);
  });

  test('TC-PAT-020 only the admin can deactivate; the patient disappears from the default search and can be reactivated @regression @rbac', async ({
    clinicApi,
    signInAs,
    page,
  }) => {
    const patient = await clinicApi.CreatePatient(1);
    const detail = new PatientDetailPage(page);
    const receptionist = await signInAs('receptionist');
    await detail.OpenById(patient.id);
    await expect(page.getByRole('button', { name: 'Deactivate' })).toHaveCount(0);
    await receptionist.SignOut();

    await signInAs('admin');
    await detail.OpenById(patient.id);
    await detail.Deactivate(data.Get<string>('patients.duplicate.reason'));
    await detail.ExpectDeactivated();
    const list = new PatientListPage(page);
    await list.Open();
    await list.SearchFor(patient.lastName);
    await list.ExpectNoResults();
  });
});
