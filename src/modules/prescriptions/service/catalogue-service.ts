import type { CatalogueHit } from './external-ports';
import { Dependency, type RxDeps } from './rx-deps';

/** Drug picker: active catalogue items from INV (name, unit and availability only; no PHI). */
export class CatalogueService {
  constructor(private readonly deps: RxDeps) {}

  Search(query: string, limit: number): CatalogueHit[] {
    const { ctx, externals } = this.deps;
    return Dependency(ctx, 'inventory', () => externals.SearchCatalogue(query, limit));
  }
}
