import { useContext, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Banner, Button, PrintLayout, Skeleton, ToastContext } from '../../../shared/ui-kit';
import { ReasonDialog } from './reason-dialog';
import { DefaultParams, ReportFilters } from './report-filters';
import { ReportView } from './report-view';
import { DownloadCsv, GetCatalog, GetReport, RecordPrint, type ReportParams, type ReportResult } from './reports-api';
import { useLoad, type LoadState } from './use-load';

type Pending = 'export' | 'print' | null;

/** Opens the browser print dialog while `printing` is true and resets when it closes. */
function usePrintDialog(printing: boolean, onDone: () => void): void {
  useEffect(() => {
    if (!printing) return undefined;
    window.addEventListener('afterprint', onDone);
    window.print();
    return () => window.removeEventListener('afterprint', onDone);
  }, [printing, onDone]);
}

interface ActionsProps {
  name: string;
  applied: ReportParams;
  onPrinted: () => void;
}

/** Export and print both ask for a reason and are audited server-side (G-04, BR-RPT-02). */
function ReportActions({ name, applied, onPrinted }: ActionsProps) {
  const toast = useContext(ToastContext);
  const [pending, setPending] = useState<Pending>(null);
  const Close = (): void => setPending(null);

  async function Export(reason: string): Promise<void> {
    await DownloadCsv(name, applied, reason);
    toast.Show('CSV export downloaded and recorded in the audit log.', 'success');
  }

  async function Print(reason: string): Promise<void> {
    await RecordPrint(name, reason);
    onPrinted();
  }

  return (
    <>
      <div className="rpt-heading__meta cms-no-print">
        <Button variant="secondary" onClick={() => setPending('print')}>
          Print
        </Button>
        <Button onClick={() => setPending('export')}>Export CSV</Button>
      </div>
      {pending === 'export' ? <ReasonDialog title="Export CSV" confirmLabel="Export" onConfirm={Export} onClose={Close} /> : null}
      {pending === 'print' ? <ReasonDialog title="Print report" confirmLabel="Print" onConfirm={Print} onClose={Close} /> : null}
    </>
  );
}

function PrintView({ report }: { report: ReportResult }) {
  return (
    <PrintLayout title={report.title} footerNote={`Generated ${new Date(report.generatedAt).toLocaleString()}`}>
      <ReportView report={report} />
    </PrintLayout>
  );
}

function ReportBody({ report, onPage }: { report: LoadState<ReportResult>; onPage: (page: number) => void }) {
  if (report.error) return <Banner kind="error">{report.error}</Banner>;
  if (!report.data) return <Skeleton lines={5} />;
  return (
    <div className={report.loading ? 'rpt-refreshing' : ''}>
      <ReportView report={report.data} onPage={onPage} />
    </div>
  );
}

/** One report: filters, results, and (for holders of reports.export) CSV export and print, both with a reason. */
export function ReportPage() {
  const { name = '' } = useParams();
  const catalog = useLoad(GetCatalog, 'catalog');
  const [applied, setApplied] = useState<ReportParams>(() => DefaultParams(name));
  const [printing, setPrinting] = useState(false);
  const report = useLoad(() => GetReport(name, applied), `${name}:${JSON.stringify(applied)}`);
  usePrintDialog(printing, () => setPrinting(false));

  const entry = catalog.data?.find((item) => item.name === name);
  if (catalog.data && !entry) {
    return (
      <Banner kind="warning">
        This report does not exist or is not available to your role. <Link to="/reports">Back to reports</Link>
      </Banner>
    );
  }
  if (printing && report.data) return <PrintView report={report.data} />;

  return (
    <div className="rpt-page">
      <div className="rpt-heading">
        <div>
          <Link className="cms-no-print" to="/reports">
            Reports
          </Link>
          <h1>{entry?.title ?? 'Report'}</h1>
        </div>
        {entry?.canExport && report.data?.available ? (
          <ReportActions name={name} applied={applied} onPrinted={() => setPrinting(true)} />
        ) : null}
      </div>
      <ReportFilters key={name} name={name} applied={applied} onApply={setApplied} />
      <ReportBody report={report} onPage={(page) => setApplied({ ...applied, page: String(page) })} />
    </div>
  );
}
