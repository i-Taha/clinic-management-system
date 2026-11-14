import { AppError } from '../../../shared/http';
import type { ListQuery, PatientPage, ViewerContext } from '../types/patient-types';
import type { PatientPresenter } from './patient-presenter';
import { MatchesName, ParseSearchQuery, SortByName } from './search-query';
import { RecordAudit, type PatientDeps } from './service-deps';

/** Patient search and listing (US-PAT-002). Equality/prefix matching on blind indexes; default 25 per page (max 100). */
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
      } else if (parsed.criteria.kind === 'name') {
        // Decrypt only the two name fields of the candidates; the full record only for the rows of this page.
        const alternatives = parsed.criteria.alternatives;
        const candidates = patients.SearchNameCandidates(db, parsed.criteria, query.active);
        const matches = SortByName(candidates.filter((candidate) => MatchesName(candidate, alternatives)));
        total = matches.length;
        records = patients.FindByIds(
          db,
          matches.slice(offset, offset + query.pageSize).map((match) => match.id),
        );
        shape = parsed.shape;
      } else {
        const page = patients.SearchPage(db, parsed.criteria, query.active, query.pageSize, offset);
        records = page.rows;
        total = page.total;
        shape = parsed.shape;
      }
      const items = this.presenter.Many(db, records, viewer);
      // The audit summary records the query SHAPE only, never the search text (AC-PAT-002-5).
      RecordAudit(this.deps, db, viewer, {
        action: 'patient.search',
        summary: `shape=${shape};active=${query.active};results=${items.length};view=${items[0]?.view ?? this.presenter.masking.MaskFor(viewer.permissions)}`,
      });
      return { items, total, page: query.page, pageSize: query.pageSize, shape, hasMore: offset + items.length < total };
    });
  }
}
