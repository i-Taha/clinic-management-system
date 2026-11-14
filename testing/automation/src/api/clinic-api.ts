import { DataProvider } from '../data/DataProvider';
import type { UserKey } from '../data/data-schema';
import { AllocateSlot, ToLocalIsoDate, type AppointmentSlot } from '../utils/slot-allocator';
import { UniqueCode, UniqueLetters, UniquePhone } from '../utils/unique';
import { ApiSession, type ApiResult } from './api-session';

export interface PatientRecord {
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  fullName: string;
  birthDate: string;
  phone: string;
}

export interface AppointmentRecord {
  id: string;
  slot: AppointmentSlot;
  doctorId: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  patient: PatientRecord;
  visitId: string;
}

export interface ItemRecord {
  id: string;
  sku: string;
  name: string;
}

interface IdOnly {
  id: string;
}

interface DoctorDto extends IdOnly {
  name: string;
}

interface InvoiceDto extends IdOnly {
  invoiceNumber: string;
  visitId: string | null;
  patientId: string;
}

interface ServiceDto extends IdOnly {
  code: string;
}

interface RxLineSettings {
  dose: string;
  frequency: string;
  durationDays: string;
}

interface NoteSettings {
  chiefComplaint: string;
  assessment: string;
}

export function Must<T>(result: ApiResult<T>, what: string): T {
  if (!result.ok) {
    throw new Error(`API preparation failed (${what}): ${result.status} ${result.errorCode} ${result.errorMessage}`);
  }
  return result.data;
}

/** Test-data preparation through the REST API (one signed-in session per role, created lazily). */
export class ClinicApi {
  private readonly data = DataProvider.Instance();
  private readonly sessions = new Map<UserKey, ApiSession>();

  constructor(private readonly workerIndex: number) {}

  async As(role: UserKey): Promise<ApiSession> {
    const existing = this.sessions.get(role);
    if (existing) return existing;
    const session = await ApiSession.SignIn(this.data.GetUser(role));
    this.sessions.set(role, session);
    return session;
  }

  /** Signs every cached API session out (the server allows only 3 concurrent sessions per user). */
  async Release(): Promise<void> {
    const open = [...this.sessions.values()];
    this.sessions.clear();
    await Promise.all(open.map((session) => session.Dispose()));
  }

  async Dispose(): Promise<void> {
    await this.Release();
  }

  /** Registers a patient (receptionist) from data.json patients.valid[index] with unique name tag and phone. */
  async CreatePatient(index = 0, overrides: Record<string, unknown> = {}): Promise<PatientRecord> {
    const template = this.data.GetData().patients.valid[index];
    if (!template) throw new Error(`patients.valid[${index}] missing in data.json`);
    const lastName = `${template.lastName}${UniqueLetters()}`;
    const birthDate = this.data.ResolveDate(template.dobDaysFromToday);
    const phone = UniquePhone();
    const receptionist = await this.As('receptionist');
    const body = {
      firstName: template.firstName,
      lastName,
      birthDate,
      sex: template.sex.charAt(0),
      phone,
      email: '',
      ...overrides,
    };
    const created = Must(await receptionist.Post<IdOnly & { mrn: string }>('/patients', body), 'create patient');
    return {
      id: created.id,
      mrn: created.mrn,
      firstName: template.firstName,
      lastName,
      fullName: `${template.firstName} ${lastName}`,
      birthDate,
      phone,
    };
  }

  async AddAllergy(patientId: string, allergen: string, reaction: string, severity: string): Promise<void> {
    const doctor = await this.As('doctor');
    Must(await doctor.Post(`/patients/${patientId}/allergies`, { allergen, reaction, severity }), 'add allergy');
  }

  async DoctorId(displayName: string): Promise<string> {
    const doctor = await this.As('doctor');
    const doctors = Must(await doctor.Get<DoctorDto[]>('/doctors'), 'list doctors');
    const found = doctors.find((entry) => entry.name === displayName);
    if (!found) throw new Error(`doctor ${displayName} not found`);
    return found.id;
  }

  async DefaultDoctorId(): Promise<string> {
    return this.DoctorId(this.data.GetUser('doctor').displayName);
  }

  /** A future slot no other worker uses (see utils/slot-allocator.ts). */
  NextSlot(): AppointmentSlot {
    return AllocateSlot(this.workerIndex);
  }

  /** A random still-free slot of the default doctor later today, or null (weekend or after hours). */
  async FindFreeSlotToday(minutesAhead = 10): Promise<AppointmentSlot | null> {
    const doctorId = await this.DefaultDoctorId();
    const receptionist = await this.As('receptionist');
    const today = ToLocalIsoDate(new Date());
    const slots = Must(await receptionist.Get<Array<{ startAt: string }>>(`/doctors/${doctorId}/slots?date=${today}`), 'free slots');
    const limit = Date.now() + minutesAhead * 60_000;
    const later = slots.filter((entry) => Date.parse(entry.startAt) > limit);
    const pick = later[Math.floor(Math.random() * later.length)];
    if (!pick) return null;
    const start = new Date(pick.startAt);
    const pad = (value: number): string => String(value).padStart(2, '0');
    return { date: today, time: `${pad(start.getHours())}:${pad(start.getMinutes())}`, startAt: pick.startAt };
  }

  async BookAppointment(patientId: string, reason?: string, chosen?: AppointmentSlot): Promise<AppointmentRecord> {
    const slot = chosen ?? AllocateSlot(this.workerIndex);
    const doctorId = await this.DefaultDoctorId();
    const receptionist = await this.As('receptionist');
    const created = Must(
      await receptionist.Post<IdOnly>('/appointments', { patientId, doctorId, startAt: slot.startAt, reason }),
      'book appointment',
    );
    return { id: created.id, slot, doctorId };
  }

  /** Starts a walk-in visit as the doctor. */
  async StartVisit(patientId: string): Promise<string> {
    const doctor = await this.As('doctor');
    const doctorId = await this.DefaultDoctorId();
    return Must(await doctor.Post<IdOnly>('/visits', { patientId, doctorId }), 'start visit').id;
  }

  async SetChiefComplaint(visitId: string, text: string): Promise<void> {
    const doctor = await this.As('doctor');
    Must(await doctor.Patch(`/visits/${visitId}`, { chiefComplaint: text }), 'visit chief complaint');
  }

  async AddDiagnosis(visitId: string, code: string): Promise<void> {
    const doctor = await this.As('doctor');
    Must(await doctor.Post(`/visits/${visitId}/diagnoses`, { icd10Code: code, isPrimary: true }), 'add diagnosis');
  }

  async CreateNote(visitId: string, body: string): Promise<string> {
    const doctor = await this.As('doctor');
    return Must(await doctor.Post<IdOnly>(`/visits/${visitId}/notes`, { noteType: 'free', body }), 'create note').id;
  }

  async SignNote(noteId: string): Promise<void> {
    const doctor = await this.As('doctor');
    Must(await doctor.Post(`/notes/${noteId}/sign`), 'sign note');
  }

  async CompleteVisit(visitId: string): Promise<void> {
    const doctor = await this.As('doctor');
    Must(await doctor.Post(`/visits/${visitId}/complete`), 'complete visit');
  }

  /** Patient + open visit with chief complaint and primary diagnosis (ready to write notes/prescriptions). */
  async OpenVisit(patientIndex = 0): Promise<{ patient: PatientRecord; visitId: string }> {
    const patient = await this.CreatePatient(patientIndex);
    const visitId = await this.StartVisit(patient.id);
    const note = this.data.Get<NoteSettings>('visits.notes.valid');
    await this.SetChiefComplaint(visitId, note.chiefComplaint);
    await this.AddDiagnosis(visitId, this.data.Get<Array<{ code: string }>>('icd10')[0]?.code ?? 'J06.9');
    return { patient, visitId };
  }

  /** Patient + completed visit (diagnosis, signed note). The billing module auto-creates a draft invoice. */
  async CompletedVisit(patientIndex = 0): Promise<{ patient: PatientRecord; visitId: string; noteId: string }> {
    const { patient, visitId } = await this.OpenVisit(patientIndex);
    const note = this.data.Get<NoteSettings>('visits.notes.valid');
    const noteId = await this.CreateNote(visitId, note.assessment);
    await this.SignNote(noteId);
    await this.CompleteVisit(visitId);
    return { patient, visitId, noteId };
  }

  /** A completed visit whose auto-created draft invoice is returned (billing clerk view). */
  async DraftInvoice(patientIndex = 0): Promise<InvoiceRecord> {
    const { patient, visitId } = await this.CompletedVisit(patientIndex);
    const billing = await this.As('billingClerk');
    const invoices = Must(await billing.Get<InvoiceDto[]>('/invoices?pageSize=100'), 'list invoices');
    const found = invoices.find((invoice) => invoice.visitId === visitId);
    if (!found) throw new Error('no draft invoice was auto-created for the completed visit');
    return { id: found.id, invoiceNumber: found.invoiceNumber, patient, visitId };
  }

  async ServiceId(code: string): Promise<string> {
    const billing = await this.As('billingClerk');
    const services = Must(await billing.Get<ServiceDto[]>('/services'), 'list services');
    const found = services.find((service) => service.code === code);
    if (!found) throw new Error(`service ${code} not found`);
    return found.id;
  }

  /** Adds the data.json invoices.fromVisit service lines to a draft invoice and issues it. */
  async IssuedInvoice(patientIndex = 0): Promise<InvoiceRecord> {
    const invoice = await this.DraftInvoice(patientIndex);
    const billing = await this.As('billingClerk');
    const codes = this.data.Get<string[]>('invoices.fromVisit.serviceCodes');
    const lines = [];
    for (const code of codes) lines.push({ serviceId: await this.ServiceId(code), quantity: 1 });
    Must(await billing.Patch(`/invoices/${invoice.id}`, { lines }), 'add invoice lines');
    Must(await billing.Post(`/invoices/${invoice.id}/issue`), 'issue invoice');
    return invoice;
  }

  async PaidInvoice(amountCents: number): Promise<{ invoice: InvoiceRecord; paymentId: string }> {
    const invoice = await this.IssuedInvoice();
    const billing = await this.As('billingClerk');
    const result = Must(
      await billing.Post<{ payment: IdOnly }>(`/invoices/${invoice.id}/payments`, { method: 'cash', amountCents }),
      'record payment',
    );
    return { invoice, paymentId: result.payment.id };
  }

  async RequestRefund(paymentId: string, amountCents: number, reason: string): Promise<void> {
    const billing = await this.As('billingClerk');
    Must(await billing.Post(`/payments/${paymentId}/refunds`, { amountCents, reason }), 'request refund');
  }

  async FindItem(search: string): Promise<ItemRecord> {
    const pharmacist = await this.As('pharmacist');
    const items = Must(await pharmacist.Get<ItemRecord[]>(`/inventory/items?q=${encodeURIComponent(search)}`), 'find item');
    const first = items[0];
    if (!first) throw new Error(`inventory item matching ${search} not found`);
    return first;
  }

  async CreateItem(name: string, category = 'medicine', unit = 'tablet', reorderLevel = 0): Promise<ItemRecord> {
    const pharmacist = await this.As('pharmacist');
    const sku = UniqueCode(this.data.GetData().inventoryFlow.newItem.sku);
    const created = Must(
      await pharmacist.Post<IdOnly>('/inventory/items', { sku, name, category, unit, reorderLevel }),
      'create item',
    );
    return { id: created.id, sku, name };
  }

  async ReceiveStock(itemId: string, quantity: number, expiryDaysFromToday: number): Promise<string> {
    const pharmacist = await this.As('pharmacist');
    const batch = Must(
      await pharmacist.Post<IdOnly>(`/inventory/items/${itemId}/batches`, {
        batchNumber: UniqueCode('LOT'),
        expiryDate: this.data.ResolveDate(expiryDaysFromToday),
        quantity,
      }),
      'receive stock',
    );
    return batch.id;
  }

  /** Issues a prescription for the item on the visit (draft -> issued). Returns the prescription id. */
  async IssuePrescription(visitId: string, item: ItemRecord, quantity: number, overrideReason?: string): Promise<string> {
    const doctor = await this.As('doctor');
    const line = this.data.Get<RxLineSettings>('rxFlow.line');
    const created = Must(
      await doctor.Post<IdOnly>('/prescriptions', {
        visitId,
        overrideReason,
        lines: [
          {
            itemId: item.id,
            drugName: item.name,
            dose: line.dose,
            frequency: line.frequency,
            durationDays: Number(line.durationDays),
            quantity,
          },
        ],
      }),
      'create prescription',
    );
    Must(await doctor.Post(`/prescriptions/${created.id}/issue`), 'issue prescription');
    return created.id;
  }

  async CreateLabOrder(visitId: string, testName: string): Promise<void> {
    const doctor = await this.As('doctor');
    Must(await doctor.Post('/lab-orders', { visitId, testName, priority: 'routine' }), 'lab order');
  }

  /** Creates a user as admin with a unique username; returns credentials for UI sign-in. */
  async CreateUser(roleId: string): Promise<{ id: string; username: string; password: string; displayName: string }> {
    const admin = await this.As('admin');
    const flow = this.data.GetData().userFlow;
    const username = `${flow.newUserBase}${UniqueLetters(6)}`;
    const displayName = String(flow.displayName);
    const created = Must(
      await admin.Post<IdOnly>('/users', { username, displayName, roleId, initialPassword: flow.tempPassword }),
      'create user',
    );
    return { id: created.id, username, password: flow.tempPassword, displayName };
  }
}
