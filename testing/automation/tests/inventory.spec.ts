import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { InventoryPage } from '../src/pages/InventoryPage';
import { UniqueCode, UniqueLetters } from '../src/utils/unique';

const data = DataProvider.Instance();

interface InventoryFlow {
  newItem: { sku: string; name: string; category: string; unit: string; reorderLevel: string };
  receive: { batchNumber: string; quantity: string; expiryDaysFromToday: number };
  expiredReceive: { batchNumber: string; quantity: string; expiryDaysFromToday: number };
  adjust: { delta: string; reason: string };
  dispenseQuantity: string;
  lowStockItem: string;
  expiredAlertItem: string;
  nearExpiryItem: string;
  expiredItemSearch: string;
}

const flow = data.Get<InventoryFlow>('inventoryFlow');

test.describe('Inventory items @inventory @US-INV-001 @FR-INV-001', () => {
  test('TC-INV-001 TC-INV-002 the pharmacist creates an item; a duplicate SKU is refused @smoke @regression', async ({ page, signInAs }) => {
    await signInAs('pharmacist');
    const inventory = new InventoryPage(page);
    await inventory.Open();
    const sku = UniqueCode(flow.newItem.sku);
    const name = `${flow.newItem.name} ${UniqueLetters()}`;
    await inventory.CreateItem(sku, name, flow.newItem.category, flow.newItem.unit, flow.newItem.reorderLevel);
    await inventory.ExpectToast('Item added');
    await inventory.SearchItems(name);
    await inventory.ExpectItemListed(name);
    await inventory.CreateItem(sku, `${name} copy`, flow.newItem.category, flow.newItem.unit, flow.newItem.reorderLevel);
    await inventory.ExpectDialogError(/SKU/i);
  });

  test('TC-INV-003 the item form validates SKU, name, unit and reorder level @regression @negative @boundary', async ({ data: testData, page, signInAs }) => {
    await signInAs('pharmacist');
    const inventory = new InventoryPage(page);
    await inventory.Open();
    const reorder = testData.Get<{ negative: number }>('boundaries.reorderLevel');
    await inventory.CreateItem('', '', flow.newItem.category, '', String(reorder.negative));
    await inventory.ExpectDialogError('SKU is required');
    await inventory.ExpectDialogError('Name is required');
    await inventory.ExpectDialogError('Unit is required');
    await inventory.ExpectDialogError('Enter a whole number, 0 or more');
    await inventory.CloseDialog();
  });

  test('TC-INV-001 admin and doctor can read the catalogue but cannot manage stock @regression @rbac', async ({ page, signInAs }) => {
    const inventory = new InventoryPage(page);
    const admin = await signInAs('admin');
    await inventory.Open();
    await inventory.ExpectManageButtonsVisible(false);
    await inventory.ExpectTabs(['Items', 'Alerts']);
    await admin.SignOut();
    await signInAs('doctor');
    await inventory.Open();
    await inventory.ExpectManageButtonsVisible(false);
  });

  test('TC-INV-010 the pharmacist sees the dispense worklist tab @regression @rbac', async ({ page, signInAs }) => {
    const inventory = new InventoryPage(page);
    await signInAs('pharmacist');
    await inventory.Open();
    await inventory.ExpectTabs(['Items', 'Dispense worklist', 'Alerts']);
  });
});

test.describe('Stock-in and adjustments @inventory @US-INV-002 @FR-INV-002', () => {
  test('TC-INV-004 TC-INV-007 the pharmacist receives stock into a new batch @smoke @regression', async ({ clinicApi, page, signInAs }) => {
    const item = await clinicApi.CreateItem(`${flow.newItem.name} ${UniqueLetters()}`);
    const batchNumber = UniqueCode(flow.receive.batchNumber);
    await signInAs('pharmacist');
    const inventory = new InventoryPage(page);
    await inventory.Open();
    await inventory.SearchItems(item.name);
    await inventory.OpenBatches(item.name);
    await inventory.ReceiveStock(batchNumber, data.ResolveDate(flow.receive.expiryDaysFromToday), flow.receive.quantity);
    await inventory.ExpectToast('Stock received');
    await inventory.ExpectBatch(batchNumber, flow.receive.quantity);
    await inventory.ExpectBatchStatus(batchNumber, 'OK');
  });

  test('TC-INV-005 a batch with a past expiry date cannot be received (expired stock blocked at the door) @regression @negative @G-10', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const item = await clinicApi.CreateItem(`${flow.newItem.name} ${UniqueLetters()}`);
    await signInAs('pharmacist');
    const inventory = new InventoryPage(page);
    await inventory.Open();
    await inventory.SearchItems(item.name);
    await inventory.OpenBatches(item.name);
    await inventory.ReceiveStock(
      UniqueCode(flow.expiredReceive.batchNumber),
      data.ResolveDate(flow.expiredReceive.expiryDaysFromToday),
      flow.expiredReceive.quantity,
    );
    await inventory.ExpectDialogError(/expir/i);
  });

  test('TC-INV-008 TC-INV-009 an adjustment needs a reason and changes the quantity on hand @regression', async ({ clinicApi, page, signInAs }) => {
    const item = await clinicApi.CreateItem(`${flow.newItem.name} ${UniqueLetters()}`);
    await clinicApi.ReceiveStock(item.id, Number(flow.receive.quantity), flow.receive.expiryDaysFromToday);
    await signInAs('pharmacist');
    const inventory = new InventoryPage(page);
    await inventory.Open();
    await inventory.SearchItems(item.name);
    await inventory.OpenBatches(item.name);
    const batchRow = page.getByRole('table', { name: /^Batches of/ }).getByRole('row').nth(1);
    const batchNumber = (await batchRow.getByRole('cell').first().textContent()) ?? '';
    await inventory.ExpectAdjustRequiresReason(batchNumber, flow.adjust.delta);
    await inventory.AdjustBatch(batchNumber, flow.adjust.delta, flow.adjust.reason);
    await inventory.ExpectToast('Adjustment recorded');
    await inventory.ExpectBatch(batchNumber, String(Number(flow.receive.quantity) + Number(flow.adjust.delta)));
  });
});

test.describe('Dispensing @inventory @US-INV-003 @FR-INV-003', () => {
  test('TC-INV-010 the pharmacist dispenses an issued prescription line and the stock is reduced @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const item = await clinicApi.CreateItem(`${flow.newItem.name} ${UniqueLetters()}`);
    await clinicApi.ReceiveStock(item.id, Number(flow.receive.quantity), flow.receive.expiryDaysFromToday);
    const { visitId } = await clinicApi.OpenVisit(0);
    await clinicApi.IssuePrescription(visitId, item, 10);
    await signInAs('pharmacist');
    const inventory = new InventoryPage(page);
    await inventory.Open();
    await inventory.OpenTab('Dispense worklist');
    await inventory.ExpectWorklistLine(item.name);
    await inventory.Dispense(item.name, flow.dispenseQuantity);
    await inventory.ExpectToast(`Dispensed ${flow.dispenseQuantity} x ${item.name}`);
    await inventory.OpenTab('Items');
    await inventory.SearchItems(item.name);
    await inventory.ExpectAvailable(item.name, String(Number(flow.receive.quantity) - Number(flow.dispenseQuantity)));
  });

  test('TC-INV-012 dispensing more than the stock is refused @regression @negative', async ({ clinicApi, page, signInAs }) => {
    const item = await clinicApi.CreateItem(`${flow.newItem.name} ${UniqueLetters()}`);
    await clinicApi.ReceiveStock(item.id, 3, flow.receive.expiryDaysFromToday);
    const { visitId } = await clinicApi.OpenVisit(1);
    await clinicApi.IssuePrescription(visitId, item, 10);
    await signInAs('pharmacist');
    const inventory = new InventoryPage(page);
    await inventory.Open();
    await inventory.OpenTab('Dispense worklist');
    await inventory.Dispense(item.name, '10');
    await inventory.ExpectDispenseError(/not enough|insufficient|stock/i);
  });

  test('TC-INV-011 expired stock can never be dispensed (409 EXPIRED_STOCK on the expired batch) @regression @sec @G-10', async ({
    clinicApi,
  }) => {
    const item = await clinicApi.FindItem(flow.expiredItemSearch);
    const { visitId } = await clinicApi.OpenVisit(2);
    const rxId = await clinicApi.IssuePrescription(visitId, item, 1);
    // Sessions are opened only now: every preparation call above releases its API sessions when it returns.
    const doctor = await clinicApi.As('doctor');
    const prescription = await doctor.Get<{ lines: Array<{ id: string }> }>(`/prescriptions/${rxId}`);
    const lineId = prescription.data.lines[0]?.id ?? '';
    const pharmacist = await clinicApi.As('pharmacist');
    const batches = await pharmacist.Get<Array<{ id: string; status: string }>>(`/inventory/items/${item.id}/batches`);
    const expired = batches.data.find((batch) => batch.status === 'expired');
    expect(expired, 'the seed contains an expired batch for this item').toBeDefined();
    const result = await pharmacist.Post('/dispensations', { prescriptionLineId: lineId, quantity: 1, batchId: expired?.id });
    expect(result.status).toBe(409);
    expect(result.errorCode).toBe('EXPIRED_STOCK');
  });
});

test.describe('Alerts @inventory @US-INV-004 @FR-INV-004', () => {
  test('TC-INV-016 TC-INV-017 low-stock, near-expiry and expired alerts list the seeded demo items @smoke @regression', async ({ page, signInAs }) => {
    await signInAs('pharmacist');
    const inventory = new InventoryPage(page);
    await inventory.Open();
    await inventory.OpenTab('Alerts');
    await inventory.ExpectAlertListed('Low stock items', flow.lowStockItem);
    await inventory.ExpectAlertListed('Near-expiry batches', flow.nearExpiryItem);
    await inventory.ExpectAlertListed('Expired batches', flow.expiredAlertItem);
  });

  test('TC-INV-016 a new item below its reorder level appears under low stock; the admin sees the same alerts @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const item = await clinicApi.CreateItem(`${flow.newItem.name} ${UniqueLetters()}`, 'medicine', 'tablet', 50);
    await signInAs('admin');
    const inventory = new InventoryPage(page);
    await inventory.Open();
    await inventory.OpenTab('Alerts');
    await inventory.ExpectAlertListed('Low stock items', item.name);
  });
});
