import { Link } from 'react-router-dom';
import { Banner } from '../../../shared/ui-kit';
import { useAuth } from '../auth/auth-context';
import { useIntegrityFailure } from './use-integrity-failure';

/** Global, non-dismissible warning for users with audit.read while the audit hash chain fails verification. */
export function IntegrityBanner() {
  const { HasPermission } = useAuth();
  const failed = useIntegrityFailure(HasPermission('audit.read'));
  if (!failed) return null;
  return (
    <div className="cms-integrity cms-no-print">
      <Banner kind="error" title="Audit log integrity failure">
        The audit trail did not pass its last integrity check and may have been tampered with.{' '}
        <Link to="/audit">Open the audit log</Link> to review and re-verify.
      </Banner>
    </div>
  );
}
