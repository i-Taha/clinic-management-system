import type { EditableLine } from './line-grid';
import type { LineDto, LineInput } from './rx-api';

let counter = 0;
export const NextKey = (): string => `line-${++counter}`;

export function FromDto(line: LineDto): EditableLine {
  return {
    key: NextKey(),
    ...(line.itemId ? { itemId: line.itemId } : {}),
    drugName: line.drugName,
    dose: line.dose,
    frequency: line.frequency,
    durationDays: String(line.durationDays),
    quantity: String(line.quantity),
    instructions: line.instructions ?? '',
  };
}

export function NewLine(itemId: string, drugName: string): EditableLine {
  return { key: NextKey(), itemId, drugName, dose: '', frequency: '', durationDays: '', quantity: '', instructions: '' };
}

const WHOLE = /^\d{1,6}$/;

/** Client-side field checks for fast feedback; the server repeats every rule. */
export function ValidateLines(lines: EditableLine[]): { inputs: LineInput[]; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const inputs: LineInput[] = lines.map((line, index) => {
    if (line.dose.trim() === '') errors[`${index}.dose`] = 'Dose is required';
    if (line.frequency.trim() === '') errors[`${index}.frequency`] = 'Frequency is required';
    if (!WHOLE.test(line.durationDays.trim()) || Number(line.durationDays) < 1) errors[`${index}.durationDays`] = 'Whole number of days, at least 1';
    if (!WHOLE.test(line.quantity.trim()) || Number(line.quantity) < 1) errors[`${index}.quantity`] = 'Whole number, at least 1';
    return {
      ...(line.itemId ? { itemId: line.itemId } : {}),
      drugName: line.drugName,
      dose: line.dose.trim(),
      frequency: line.frequency.trim(),
      durationDays: Number(line.durationDays),
      quantity: Number(line.quantity),
      ...(line.instructions.trim() ? { instructions: line.instructions.trim() } : {}),
    };
  });
  return { inputs, errors };
}

/** Server keys look like `lines.0.dose`; the grid uses `0.dose`. */
export function GridErrors(messages: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(messages)
      .filter(([key]) => key.startsWith('lines.'))
      .map(([key, message]) => [key.slice('lines.'.length), message]),
  );
}

export function BuildBody(inputs: LineInput[], notes: string, overrideReason: string | undefined) {
  return {
    lines: inputs,
    ...(notes.trim() ? { notes: notes.trim() } : {}),
    ...(overrideReason ? { overrideReason } : {}),
  };
}
