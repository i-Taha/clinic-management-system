import type { ClinicModule, ModuleContext, ModuleManifest } from '../../shared/module-api';
import { BuildSubscriptions } from './events/inventory-subscriptions';
import manifestJson from './module.manifest.json';
import { RegisterAlertRoutes } from './routes/alert-routes';
import { RegisterDispensationRoutes } from './routes/dispensation-routes';
import { RegisterReportQueries } from './reports/report-queries';
import { RegisterItemRoutes } from './routes/item-routes';
import { RegisterStockRoutes } from './routes/stock-routes';
import { BuildServices } from './service/build-services';
import type { CatalogueEntry, ItemView } from './types/inventory-types';

export const manifest = manifestJson as ModuleManifest;

export type { CatalogueEntry, ItemView, IssuedLinesSource } from './types/inventory-types';

/** Public interface of INV (component-design M7). Other modules import only this file. */
export interface InventoryPublicApi {
  SearchCatalogue(query: string, limit?: number): CatalogueEntry[];
  GetItem(id: string): ItemView | null;
  GetAvailableQuantity(itemId: string): number;
}

let activeApi: InventoryPublicApi | null = null;

function RequireApi(): InventoryPublicApi {
  if (!activeApi) throw new Error('Inventory module is not initialised');
  return activeApi;
}

/** Active catalogue entries matching name or SKU (used by RX drug picker). Inactive items are never returned. */
export function SearchCatalogue(query: string, limit?: number): CatalogueEntry[] {
  return RequireApi().SearchCatalogue(query, limit);
}

/** One item with stock totals, or null when unknown. */
export function GetItem(id: string): ItemView | null {
  return RequireApi().GetItem(id);
}

/** Units that can be dispensed today (expired batches excluded). */
export function GetAvailableQuantity(itemId: string): number {
  return RequireApi().GetAvailableQuantity(itemId);
}

export function CreateModule(ctx: ModuleContext): ClinicModule & { api: InventoryPublicApi } {
  const services = BuildServices(ctx);
  RegisterReportQueries(ctx);
  const router = ctx.http.CreateRouter();
  const routeDeps = { ctx, services };
  RegisterItemRoutes(router, routeDeps);
  RegisterStockRoutes(router, routeDeps);
  RegisterDispensationRoutes(router, routeDeps);
  RegisterAlertRoutes(router, routeDeps);

  const api: InventoryPublicApi = {
    SearchCatalogue: (query, limit) => services.items.SearchCatalogue(query, limit),
    GetItem: (id) => services.items.Find(id),
    GetAvailableQuantity: (itemId) => services.items.GetAvailableQuantity(itemId),
  };
  activeApi = api;

  return {
    code: 'INV',
    manifest,
    router,
    api,
    subscriptions: BuildSubscriptions(ctx, services.worklist),
    Shutdown: () => {
      if (Object.is(activeApi, api)) activeApi = null;
    },
  };
}
