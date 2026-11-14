import type { PrescriptionRepository } from '../repository/prescription-repository';
import type { LineRow, PrescriptionDto, PrescriptionLineDto, PrescriptionRow } from '../types/rx-types';

export function PresentLine(repo: PrescriptionRepository, line: LineRow): PrescriptionLineDto {
  return {
    id: line.id,
    lineNo: line.lineNo,
    itemId: line.itemId,
    drugName: line.drugName,
    strength: line.strength,
    dose: line.dose,
    frequency: line.frequency,
    durationDays: line.durationDays,
    quantity: line.quantity,
    dispensedQuantity: line.dispensedQuantity,
    instructions: repo.DecryptInstructions(line),
  };
}

/** `includeClinicalNotes` is false for readers without rx.write (pharmacist, nurse): minimum necessary (G-32). */
export function PresentPrescription(
  repo: PrescriptionRepository,
  row: PrescriptionRow,
  lines: LineRow[],
  includeClinicalNotes: boolean,
): PrescriptionDto {
  return {
    id: row.id,
    visitId: row.visitId,
    patientId: row.patientId,
    doctorId: row.doctorId,
    status: row.status,
    issuedAt: row.issuedAt,
    notes: includeClinicalNotes ? repo.DecryptNotes(row) : null,
    allergyOverrideReason: includeClinicalNotes ? repo.DecryptOverrideReason(row) : null,
    cancelReason: row.cancelReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lines: lines.map((line) => PresentLine(repo, line)),
  };
}
