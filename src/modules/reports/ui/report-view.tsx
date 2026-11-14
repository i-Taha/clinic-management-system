import { Banner, Button, DataTable, type DataColumn } from '../../../shared/ui-kit';
import { FormatCell, FormatValue } from './format';
import type { ReportResult, ReportSection } from './reports-api';

type Row = ReportSection['rows'][number];

function Pager({ paging, onPage }: { paging: NonNullable<ReportSection['paging']>; onPage: (page: number) => void }) {
  const first = paging.total === 0 ? 0 : (paging.page - 1) * paging.pageSize + 1;
  const last = Math.min(paging.total, paging.page * paging.pageSize);
  return (
    <div className="rpt-pager cms-no-print" role="group" aria-label="Pages">
      <span role="status">
        Showing {first} to {last} of {paging.total}
      </span>
      <Button variant="secondary" disabled={paging.page <= 1} onClick={() => onPage(paging.page - 1)}>
        Previous page
      </Button>
      <Button variant="secondary" disabled={!paging.hasMore} onClick={() => onPage(paging.page + 1)}>
        Next page
      </Button>
    </div>
  );
}

function SectionTable({ section, onPage }: { section: ReportSection; onPage?: (page: number) => void }) {
  const columns: DataColumn<Row>[] = section.columns.map((column) => ({
    key: column.key,
    header: column.label,
    Cell: (row) => <span className={column.kind === 'text' ? '' : 'rpt-num'}>{FormatCell(row[column.key], column.kind)}</span>,
  }));
  return (
    <section className="rpt-section">
      <h2>{section.title}</h2>
      <DataTable
        columns={columns}
        rows={section.rows}
        RowKey={(row) => JSON.stringify(row)}
        caption={section.title}
        emptyTitle="No data for this selection"
        emptyMessage="Try a wider date range."
      />
      {section.paging && onPage ? <Pager paging={section.paging} onPage={onPage} /> : null}
    </section>
  );
}

/** Summary figures + tables of one report (the same view is used on screen and in the print layout). */
export function ReportView({ report, onPage }: { report: ReportResult; onPage?: (page: number) => void }) {
  if (!report.available) {
    return (
      <Banner kind="info" title="Not available">
        {report.unavailableNote ?? 'This report is not available.'}
      </Banner>
    );
  }
  return (
    <div className="rpt-report">
      {report.summary.length > 0 ? (
        <dl className="rpt-summary">
          {report.summary.map((item) => (
            <div key={item.label} className="rpt-summary__item">
              <dt>{item.label}</dt>
              <dd>{FormatValue(item.value, item.kind)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {report.sections.map((section) => (
        <SectionTable key={section.id} section={section} onPage={onPage} />
      ))}
    </div>
  );
}
