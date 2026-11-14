/**
 * Typed domain events (architecture 3.2). Payloads carry IDs only, never PHI.
 * Add new events here so publishers and subscribers stay type-safe.
 */
export interface ClinicEventMap {
  PatientRegistered: { patientId: string };
  PatientUpdated: { patientId: string };
  PatientDeactivated: { patientId: string };
  PatientReactivated: { patientId: string };
  AppointmentBooked: { appointmentId: string; patientId: string; doctorId: string };
  AppointmentRescheduled: { appointmentId: string; previousAppointmentId: string };
  AppointmentCancelled: { appointmentId: string };
  PatientCheckedIn: { appointmentId: string };
  VisitStarted: { visitId: string; appointmentId: string | null; patientId: string };
  VisitCompleted: { visitId: string; patientId: string; appointmentId: string | null };
  NoteSigned: { noteId: string; visitId: string };
  PrescriptionIssued: { prescriptionId: string; patientId: string };
  PrescriptionCancelled: { prescriptionId: string };
  LabResulted: { labOrderId: string };
  DispensationRecorded: { dispensationId: string; prescriptionLineId: string; quantity: number };
  StockLow: { itemId: string };
  StockNearExpiry: { itemId: string; batchId: string };
  InvoiceIssued: { invoiceId: string };
  InvoiceVoided: { invoiceId: string };
  PaymentRecorded: { paymentId: string; invoiceId: string };
  RefundApproved: { refundId: string; invoiceId: string };
  UserLoggedIn: { userId: string };
  UserLoggedOut: { userId: string };
  UserDeactivated: { userId: string };
  BreakGlassStarted: { breakGlassId: string; patientId: string };
  AuditIntegrityFailed: { firstBadSeq: number };
  ModuleStateChanged: { code: string; state: 'ok' | 'degraded' | 'disabled' };
  BackupCompleted: { backupId: string };
  RestoreCompleted: { backupId: string };
}

export type ClinicEventName = keyof ClinicEventMap;
