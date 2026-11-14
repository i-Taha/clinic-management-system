import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/ui-kit';
import type { Visit, PatientBanner as PatientBannerData } from './vis-api';

function AllergyLine({ banner }: { banner: PatientBannerData }) {
  if (banner.unavailable || !banner.allergies) return <Badge kind="warning">Allergy information unavailable</Badge>;
  const { allergyStatus, allergies } = banner.allergies;
  if (allergyStatus === 'none_known') return <Badge kind="success">No known allergies</Badge>;
  if (allergyStatus === 'unknown' || allergies.length === 0) return <Badge kind="warning">Allergy status not recorded</Badge>;
  return (
    <span className="vis-allergies">
      <Badge kind="danger">Allergies</Badge>{' '}
      {allergies.map((allergy) => (
        <Badge key={allergy.id} kind="danger">
          {allergy.allergen}
          {allergy.reaction ? ` (${allergy.reaction})` : ''}
        </Badge>
      ))}
    </span>
  );
}

/** Workspace header: patient, doctor, visit status and allergies (advisory display only, G-09). */
export function PatientBanner({ visit, banner }: { visit: Visit; banner: PatientBannerData }) {
  return (
    <header className="vis-banner" aria-label="Patient banner">
      <div>
        <h1 className="vis-banner__name">{banner.displayName ?? 'Patient'}</h1>
        <Link to={`/patients/${visit.patientId}`}>Open patient record</Link>
      </div>
      <div className="vis-banner__meta">
        <span>Doctor: {visit.doctorName ?? 'unknown'}</span>
        <Badge kind={visit.status === 'open' ? 'info' : 'success'}>{visit.status === 'open' ? 'Open' : 'Completed'}</Badge>
      </div>
      <div className="vis-banner__allergies">
        <AllergyLine banner={banner} />
      </div>
      {banner.unavailable ? <p className="vis-muted">Patient details are temporarily unavailable; the visit can still be documented.</p> : null}
    </header>
  );
}
