import { Banner, Button, PrintLayout, Skeleton, SimulatedBadge } from '../../../shared/ui-kit';
import { GetPrintData } from './billing-api';
import { FormatCents, FormatDate } from './money';
import { useLoad } from './use-load';

/** US-BIL-007: printable invoice and receipt. Controls carry `cms-no-print`; DRAFT and SIMULATED are marked. */
export function InvoicePrint({ invoiceId, onBack }: { invoiceId: string; onBack: () => void }) {
  const load = useLoad(() => GetPrintData(invoiceId), `print-${invoiceId}`);
  if (load.error) return <Banner kind="error">{load.error}</Banner>;
  if (!load.data) return <Skeleton lines={6} />;
  const { invoice, clinic } = load.data;
  const clinicLine = [clinic.phone, clinic.address].filter(Boolean).join(' | ');

  return (
    <div>
      <div className="bil-toolbar cms-no-print">
        <Button variant="secondary" onClick={onBack}>Back</Button>
        <Button onClick={() => window.print()}>Print</Button>
      </div>
      <PrintLayout title={`Invoice ${invoice.invoiceNumber}`} clinicName={clinic.name || undefined} footerNote="Thank you.">
        {clinicLine ? <p>{clinicLine}</p> : null}
        {load.data.isDraft ? <p className="bil-mark">DRAFT - not yet issued</p> : null}
        {load.data.isVoid ? <p className="bil-mark">VOID</p> : null}
        <p>Patient: {invoice.patientName ?? 'Unknown'} | Issued: {FormatDate(invoice.issuedAt) || 'not issued'}</p>
        <table className="bil-print-table">
          <thead>
            <tr><th scope="col">Description</th><th scope="col">Qty</th><th scope="col">Unit</th><th scope="col">Total</th></tr>
          </thead>
          <tbody>
            {invoice.lines.map((line) => (
              <tr key={line.id}>
                <td>{line.description}</td><td>{line.quantity}</td><td>{FormatCents(line.unitPriceCents)}</td><td>{FormatCents(line.lineTotalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="bil-totals">
          <dt>Subtotal</dt><dd>{FormatCents(invoice.subtotalCents)}</dd>
          {invoice.discountCents > 0 ? (<><dt>Discount</dt><dd>-{FormatCents(invoice.discountCents)}</dd></>) : null}
          {invoice.taxCents > 0 ? (<><dt>Tax</dt><dd>{FormatCents(invoice.taxCents)}</dd></>) : null}
          <dt>Total</dt><dd>{FormatCents(invoice.totalCents)}</dd>
          <dt>Paid</dt><dd>{FormatCents(invoice.paidCents)}</dd>
          {invoice.refundedCents > 0 ? (<><dt>Refunded</dt><dd>{FormatCents(invoice.refundedCents)}</dd></>) : null}
          <dt>Balance due</dt><dd>{FormatCents(invoice.balanceCents)}</dd>
        </dl>
        {invoice.payments.length > 0 ? (
          <>
            <h2>Payments and receipts</h2>
            <ul>
              {invoice.payments.map((payment) => (
                <li key={payment.id}>
                  {payment.receiptNumber}: {FormatCents(payment.amountCents)} {payment.method === 'cash' ? 'cash' : 'card'} on {FormatDate(payment.receivedAt)}{' '}
                  {payment.isSimulated ? <SimulatedBadge /> : null}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {load.data.simulatedNotice ? <p>{load.data.simulatedNotice}</p> : null}
      </PrintLayout>
    </div>
  );
}
