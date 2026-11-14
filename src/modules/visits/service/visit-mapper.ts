import type { DiagnosisRow, DiagnosisDto, NoteDto, NoteRow, VisitDto, VisitRow } from '../types/visit-types';
import { VerifyNoteMac } from './note-mac';
import { DoctorNameOf, type VisDeps } from './vis-deps';

export function ToVisitDto(deps: VisDeps, row: VisitRow): VisitDto {
  return {
    id: row.id,
    appointmentId: row.appointmentId,
    patientId: row.patientId,
    doctorId: row.doctorId,
    doctorName: DoctorNameOf(deps, row.doctorId),
    status: row.status,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...deps.visits.ReadContent(row),
  };
}

export function ToDiagnosisDto(deps: VisDeps, row: DiagnosisRow): DiagnosisDto {
  const code = deps.icd10.FindAny(row.icd10Code);
  return {
    id: row.id,
    visitId: row.visitId,
    icd10Code: row.icd10Code,
    description: code?.description ?? '',
    source: code?.source ?? '',
    isPrimary: row.isPrimary,
    comment: deps.diagnoses.ReadComment(row),
    createdAt: row.createdAt,
  };
}

export function ToNoteDto(deps: VisDeps, row: NoteRow): NoteDto {
  const body = deps.notes.ReadBody(row);
  return {
    id: row.id,
    visitId: row.visitId,
    noteType: row.noteType,
    body,
    status: row.status,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    signedBy: row.signedBy,
    signedAt: row.signedAt,
    integrityOk: row.status === 'signed' ? VerifyNoteMac(deps.ctx.crypto.keys.noteMacKey, body, row.contentMac) : null,
    addendumCount: deps.addenda.CountForNote(row.id),
  };
}
