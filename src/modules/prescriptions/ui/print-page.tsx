import { Link, useParams } from 'react-router-dom';
import { Banner, Button, PrintLayout, Skeleton } from '../../../shared/ui-kit';
import { GetPrintable } from './rx-api';
import { useLoad } from './use-load';

/**
 * Printable prescription. Opening it is audited as rx.print on the server. Only what the pharmacy needs is shown:
 * patient name, doctor, date and the lines; no notes, no diagnosis, no allergy text.
 */
export function PrintPage() {
  const { id = '' } = useParams();
  const load = useLoad(() => GetPrintable(id), id);
  if (load.loading) return <Skeleton />;
  if (load.error || !load.data) return <Banner kind="error">{load.error ?? 'Nothing to print'}</Banner>;
  const rx = load.data;
  return (
    <div>
      <div className="cms-no-print rx-actions">
        <Link className="cms-btn cms-btn--secondary" to={`/prescriptions/${rx.prescriptionId}`}>Back</Link>
        <Button onClick={() => window.print()}>Print</Button>
      </div>
      <PrintLayout title="Prescription" clinicName={rx.clinic.name} footerNote={rx.notice}>
        <p>{[rx.clinic.address, rx.clinic.phone].filter(Boolean).join(' - ')}</p>
        <dl className="rx-print-meta">
          <dt>Date</dt>
          <dd>{rx.date.slice(0, 10)}</dd>
          <dt>Patient</dt>
          <dd>{rx.patientName ?? 'Not available'}</dd>
          <dt>Prescribing doctor</dt>
          <dd>{rx.doctorName ?? 'Not available'}</dd>
        </dl>
        <table className="rx-print-table">
          <caption className="rx-sr-only">Prescribed items</caption>
          <thead>
            <tr>
              {['Drug', 'Dose', 'Frequency', 'Days', 'Quantity', 'Instructions'].map((heading) => (
                <th scope="col" key={heading}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rx.lines.map((line) => (
              <tr key={line.id}>
                <td>{line.drugName}</td>
                <td>{line.dose}</td>
                <td>{line.frequency}</td>
                <td>{line.durationDays}</td>
                <td>{line.quantity}</td>
                <td>{line.instructions ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PrintLayout>
    </div>
  );
}
