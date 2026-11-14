import { useSearchParams } from 'react-router-dom';
import { LabsPanel } from './labs-panel';

/** `/prescriptions/labs` (optionally `?visitId=`): the target of the Labs tab link in the visit workspace. */
export function LabsPage() {
  const [search] = useSearchParams();
  return (
    <div className="rx-page">
      <h1 className="rx-heading">Lab orders</h1>
      <p className="rx-muted">Results are entered by hand. The abnormal flag is the entering nurse's own assessment.</p>
      <LabsPanel visitId={search.get('visitId') ?? undefined} />
    </div>
  );
}
