import { Banner, TextField } from '../../../shared/ui-kit';
import type { RxWarning } from './rx-api';

interface WarningPanelProps {
  warnings: RxWarning[];
  reason: string;
  reasonError?: string | undefined;
  onReasonChange: (value: string) => void;
}

const LabelOf = (type: RxWarning['type']): string => (type === 'allergy' ? 'Allergy' : 'Duplicate therapy');

/**
 * Advisory warnings (G-09): they never block, but continuing needs a reason that is stored and audited.
 * Matching is by recorded allergy text and by the same drug on an active prescription only; there is no drug
 * interaction or drug class knowledge in this system.
 */
export function WarningPanel({ warnings, reason, reasonError, onReasonChange }: WarningPanelProps) {
  return (
    <section className="rx-warnings" aria-labelledby="rx-warning-heading">
      <Banner kind="warning" title="Advisory warnings">
        <h2 id="rx-warning-heading" className="rx-sr-only">Advisory warnings</h2>
        <ul>
          {warnings.map((warning, index) => (
            <li key={`${warning.type}-${warning.lineIndex}-${index}`}>
              <strong>{LabelOf(warning.type)}</strong> (line {warning.lineIndex + 1}): {warning.message}
            </li>
          ))}
        </ul>
        <p>The decision is yours. To continue anyway, record your reason; it is saved with the prescription and audited.</p>
      </Banner>
      <TextField
        label="Reason for continuing despite the warning"
        value={reason}
        error={reasonError}
        maxLength={500}
        onChange={(event) => onReasonChange(event.target.value)}
      />
    </section>
  );
}
