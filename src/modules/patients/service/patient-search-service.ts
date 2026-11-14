import { AppError } from '../../../shared/http';
import type { ListQuery, PatientPage, ViewerContext } from '../types/patient-types';
import type { PatientPresenter } from './patient-presenter';
import { MatchesName, ParseSearchQuery, SortByName } from './search-query';
import { RecordAudit, type PatientDeps } from './service-deps';

/** Patient search and listing (US-PAT-002). Equality/prefix matching on blind indexes; default 25 per page. */
export class PatientSearchService {
  constructor(
    private readonly deps: PatientDeps,
    private readonly presenter: PatientPresenter,
  ) {}

  Search(query: ListQuery, viewer: ViewerContext): PatientPage {
    const parsed = ParseSearchQuery(query.q);
    if (parsed.kind === 'invalid') throw AppError.Validation('Validation failed', { q: [parsed.message] });
    const { patients } = this.deps;
    const offset = (query.page - 1) * query.pageSize;

    return this.deps.ctx.WithTransaction((db) => {
      let records;
      let total;
      let shape: string;
      if (parsed.kind === 'list') {
        const page = patients.ListPage(db, query.active, query.pageSize, offset);
        records = page.rows;
        total = page.total;
        shape = 'list';
      } else {
        let matches = patients.Search(db, parsed.criteria, query.active);
        if (parsed.criteria.kind === 'name') {
          const alternatives = parsed.criteria.alternatives;
          matches = SortByName(matches.filter((record) => MatchesName(record, alternatives)));
        }
        total = matches.length;
        records = matches.slice(offset, offset + query.pageSize);
        shape = parsed.shape;
      }
      const items = this.presenter.Many(db, records, viewer);
      // The audit summary records the query SHAPE only, never the search text (AC-PAT-002-5).
      RecordAudit(this.deps, db, viewer, {
        action: 'patient.search',
        summary: `shape=${shape};active=${query.active};results=${items.length};view=${items[0]?.view ?? this.presenter.masking.MaskFor(viewer.permissions)}`,
      });
      return { items, total, page: query.page, pageSize: query.pageSize, shape };
    });
  }
}
