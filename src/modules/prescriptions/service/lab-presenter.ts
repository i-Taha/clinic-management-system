import type { LabRepository } from '../repository/lab-repository';
import type { LabHistoryEntry, LabOrderDto, LabOrderRow, LabResultDto, LabResultRow } from '../types/rx-types';

/** Shape of the encrypted `result_enc` document: current value plus earlier values replaced by corrections. */
export interface ResultDocument {
  value: string;
  history: LabHistoryEntry[];
}

export function ParseResultDocument(raw: string): ResultDocument {
  const parsed = JSON.parse(raw) as Partial<ResultDocument>;
  return { value: String(parsed.value ?? ''), history: Array.isArray(parsed.history) ? parsed.history : [] };
}

export function PresentResult(labs: LabRepository, row: LabResultRow): LabResultDto {
  const document = ParseResultDocument(labs.DecryptResultDocument(row));
  return {
    id: row.id,
    value: document.value,
    unit: row.unit,
    referenceRange: row.referenceRange,
    abnormalFlag: row.abnormalFlag,
    comment: labs.DecryptResultComment(row),
    enteredBy: row.enteredBy,
    enteredAt: row.enteredAt,
    history: document.history,
  };
}

export function PresentOrder(labs: LabRepository, row: LabOrderRow, result: LabResultRow | null): LabOrderDto {
  return {
    id: row.id,
    visitId: row.visitId,
    patientId: row.patientId,
    testName: row.testName,
    priority: row.priority,
    status: row.status,
    notes: labs.DecryptOrderNotes(row),
    orderedBy: row.orderedBy,
    orderedAt: row.orderedAt,
    result: result ? PresentResult(labs, result) : null,
  };
}
