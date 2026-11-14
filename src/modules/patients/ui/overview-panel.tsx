import { Link } from 'react-router-dom';
import type { PatientDto } from './patient-api';

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value === null || value === undefined || value === '' ? '-' : value}</dd>
    </>
  );
}

/** Overview tab. Masked views show only what the role may see; the missing fields simply are not present. */
export function OverviewPanel({ patient }: { patient: PatientDto }) {
  const masked = patient.view === 'masked';
  const address = [patient.address, patient.city, patient.state, patient.postalCode]
    .filter(Boolean)
    .join(', ');
  return (
    <div className="pat-panel">
      <h2>Demographics</h2>
      {masked ? (
        <p className="pat-muted">Some details are hidden for your role (minimum necessary).</p>
      ) : null}
      <dl className="pat-dl">
        <Row label="MRN" value={patient.mrn} />
        <Row label="Name" value={`${patient.firstName} ${patient.lastName}`} />
        {masked ? (
          <Row label="Age band" value={patient.ageBand} />
        ) : (
          <Row label="Date of birth" value={`${patient.birthDate} (age ${patient.age})`} />
        )}
        <Row label="Sex" value={patient.sex} />
        <Row label="Phone" value={patient.phone} />
        <Row label="Email" value={patient.email} />
        {masked ? null : (
          <>
            <Row label="Address" value={address} />
            <Row label="Blood group" value={patient.bloodGroup} />
            <Row
              label="Emergency contact"
              value={[patient.emergencyContact?.name, patient.emergencyContact?.phone]
                .filter(Boolean)
                .join(' - ')}
            />
            <Row label="Notes" value={patient.notes} />
            <Row
              label="Registered"
              value={patient.createdAt ? new Date(patient.createdAt).toLocaleString() : null}
            />
            {patient.isActive ? null : <Row label="Deactivation reason" value={patient.deactivationReason} />}
          </>
        )}
      </dl>
      <h2>Related records</h2>
      <p className="pat-muted">
        Placeholders until the other modules are connected:{' '}
        <Link to={`/visits?patientId=${patient.id}`}>Visits</Link> |{' '}
        <Link to={`/billing?patientId=${patient.id}`}>Billing</Link>
      </p>
    </div>
  );
}
