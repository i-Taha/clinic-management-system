import { AppError, type FieldErrors } from '../../../shared/http';
import type { ModuleContext } from '../../../shared/module-api';
import type { LineInput } from '../types/rx-types';
import type { RxExternals } from './external-ports';
import { Dependency } from './rx-deps';
import { MaxDurationDays } from './rx-settings';

/**
 * Validates business rules of prescription lines that Zod cannot know: duration ceiling (configurable placeholder,
 * CQ-020, disabled by default), drug must be an active catalogue item when `itemId` is given, controlled items are
 * refused (BR-RX-03). The catalogue name replaces the typed drug name so dispensing matches what was prescribed.
 */
export function ResolveLines(ctx: ModuleContext, externals: RxExternals, lines: readonly LineInput[]): LineInput[] {
  const maxDays = MaxDurationDays(ctx);
  const errors: FieldErrors = {};
  const resolved = lines.map((line, index) => {
    if (maxDays !== null && line.durationDays > maxDays) {
      errors[`lines.${index}.durationDays`] = [`Duration must be at most ${maxDays} days (configured limit)`];
    }
    if (!line.itemId) return line;
    const drug = Dependency(ctx, 'inventory', () => externals.FindDrug(line.itemId as string));
    if (!drug || !drug.isActive) {
      errors[`lines.${index}.itemId`] = ['This drug is not in the active catalogue'];
      return line;
    }
    if (drug.isControlled) {
      throw AppError.BusinessRule('BR-RX-03', 'Controlled-substance prescribing is not supported');
    }
    return { ...line, drugName: drug.name };
  });
  if (Object.keys(errors).length > 0) throw AppError.Validation('Validation failed', errors);
  return resolved;
}

/** Advisory checks only need the authoritative drug names; unknown items keep the typed name (no errors here). */
export function ResolveDrugNames(ctx: ModuleContext, externals: RxExternals, lines: readonly LineInput[]): LineInput[] {
  return lines.map((line) => {
    if (!line.itemId) return line;
    const drug = Dependency(ctx, 'inventory', () => externals.FindDrug(line.itemId as string));
    return drug ? { ...line, drugName: drug.name } : line;
  });
}
