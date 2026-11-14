import type { ModuleContext } from '../../../shared/module-api';
import { BatchRepository } from '../repository/batch-repository';
import { DispensationRepository } from '../repository/dispensation-repository';
import { ItemRepository } from '../repository/item-repository';
import { StockMovementRepository } from '../repository/stock-movement-repository';
import { AlertService } from './alert-service';
import { BatchService } from './batch-service';
import { DispenseService } from './dispense-service';
import type { InventoryDeps } from './inventory-deps';
import { ItemService } from './item-service';
import { StockService } from './stock-service';
import { WorklistService } from './worklist-service';

export interface InventoryServices {
  items: ItemService;
  batches: BatchService;
  stock: StockService;
  dispense: DispenseService;
  alerts: AlertService;
  worklist: WorklistService;
}

/** Composition of repositories and services for one module instance. */
export function BuildServices(ctx: ModuleContext): InventoryServices {
  const deps: InventoryDeps = {
    ctx,
    items: new ItemRepository(ctx.db),
    batches: new BatchRepository(ctx.db),
    movements: new StockMovementRepository(ctx.db),
    dispensations: new DispensationRepository(ctx.db),
  };
  const alerts = new AlertService(deps);
  const worklist = new WorklistService(deps);
  const stock = new StockService(deps, alerts);
  return {
    items: new ItemService(deps),
    batches: new BatchService(deps),
    stock,
    dispense: new DispenseService(deps, stock, alerts, worklist),
    alerts,
    worklist,
  };
}
