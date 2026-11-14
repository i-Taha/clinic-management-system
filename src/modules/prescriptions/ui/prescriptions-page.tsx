import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SelectField } from '../../../shared/ui-kit';
import { PrescriptionsPanel } from './prescriptions-panel';
import { usePermissions } from './rx-api';

const FILTERS = [
  { value: '', label: 'All prescriptions' },
  { value: 'issued,partially_dispensed', label: 'Awaiting dispensing' },
  { value: 'draft', label: 'Drafts' },
  { value: 'dispensed', label: 'Dispensed' },
  { value: 'cancelled', label: 'Cancelled' },
];

/** Prescription list. With `?visitId=` it shows that visit's prescriptions and offers a new one (VIS tab link target). */
export function PrescriptionsPage() {
  const [search] = useSearchParams();
  const visitId = search.get('visitId') ?? undefined;
  const [status, setStatus] = useState('');
  const { Has } = usePermissions();
  return (
    <div className="rx-page">
      <div className="rx-toolbar">
        <h1 className="rx-heading">Prescriptions</h1>
        {visitId ? null : <SelectField label="Show" options={FILTERS} value={status} onChange={(event) => setStatus(event.target.value)} />}
        {visitId && Has('rx.write') ? (
          <Link className="cms-btn" to={`/prescriptions/new?visitId=${encodeURIComponent(visitId)}`}>New prescription</Link>
        ) : null}
      </div>
      <PrescriptionsPanel visitId={visitId} status={status} />
    </div>
  );
}
