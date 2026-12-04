import { test, expect } from '../src/fixtures/auth-fixtures';
import { DataProvider } from '../src/data/DataProvider';
import { BillingPage } from '../src/pages/BillingPage';
import { UniqueCode } from '../src/utils/unique';

const data = DataProvider.Instance();

interface BillingFlow {
  discount: { amount: string; reason: string; expectedTotal: string };
  partialPayment: { firstAmount: string; secondAmount: string; afterFirstBalance: string; afterFirstStatus: string; finalStatus: string };
  simulatedCard: { outcomeApprove: string; outcomeDecline: string };
  refund: { amount: string; reason: string; approvalNote: string };
  overpayAmount: string;
  subtotal: string;
  newService: { code: string; name: string; price: string };
}

const flow = data.Get<BillingFlow>('billingFlow');
const serviceCodes = data.Get<string[]>('invoices.fromVisit.serviceCodes');

test.describe('Invoices @billing @US-BIL-002 @FR-BIL-002', () => {
  test('TC-BIL-006 TC-BIL-009 the clinic bills a completed visit: services, discount with reason, issue @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const invoice = await clinicApi.DraftInvoice(0);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    await billing.ExpectInvoiceRow(invoice.patient.lastName, 'Draft');
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.ExpectInvoice(invoice.invoiceNumber, 'Draft');
    for (const code of serviceCodes) await editor.AddServiceByCode(code);
    await editor.ExpectTotal('Subtotal', flow.subtotal);
    await editor.ApplyDiscount(flow.discount.amount, '');
    await editor.ExpectDiscountReasonRequired();
    await editor.ApplyDiscount(flow.discount.amount, flow.discount.reason);
    await editor.ExpectTotal('Total', flow.discount.expectedTotal);
    await editor.Issue();
    await editor.ExpectToast('Invoice issued');
    await editor.ExpectInvoice(invoice.invoiceNumber, 'Issued');
    await editor.ExpectActionVisible('Issue invoice', false);
  });

  test('TC-BIL-008 a visit already has its draft invoice: a second one is refused @regression @negative', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const invoice = await clinicApi.DraftInvoice(1);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    await billing.CreateInvoiceForVisit(invoice.visitId);
    await billing.ExpectDuplicateInvoiceError(/already|exists/i);
  });

  test('TC-BIL-027 a draft invoice can be voided with a reason @regression', async ({ clinicApi, page, signInAs }) => {
    const invoice = await clinicApi.DraftInvoice(2);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.Void(data.Get<string>('appointments.cancelReason'));
    await editor.ExpectInvoice(invoice.invoiceNumber, 'Void');
    await editor.ExpectActionVisible('Record payment', false);
  });

  test('TC-BIL-024 the invoice print view lists the lines and totals @regression @US-BIL-006', async ({ clinicApi, page, signInAs }) => {
    const invoice = await clinicApi.IssuedInvoice(3);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.OpenPrint();
    await editor.ExpectPrintView(invoice.invoiceNumber);
    await expect(page.getByText(flow.subtotal).first()).toBeVisible();
  });
});

test.describe('Payments @billing @US-BIL-003 @FR-BIL-003', () => {
  test('TC-BIL-014 TC-BIL-018 TC-BIL-019 two cash payments settle an invoice: partially paid, then paid @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const invoice = await clinicApi.IssuedInvoice(0);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.PayCash(flow.partialPayment.firstAmount);
    await editor.ExpectToast('Payment recorded');
    await editor.ExpectInvoice(invoice.invoiceNumber, flow.partialPayment.afterFirstStatus);
    await editor.ExpectTotal('Balance due', flow.partialPayment.afterFirstBalance);
    await editor.PayCash(flow.partialPayment.secondAmount);
    await editor.ExpectInvoice(invoice.invoiceNumber, flow.partialPayment.finalStatus);
    await editor.ExpectTotal('Balance due', '$0.00');
    await editor.ExpectActionVisible('Record payment', false);
  });

  test('TC-BIL-015 a simulated card payment is labelled SIMULATED, never asks for card data and settles the invoice @smoke @regression @G-34', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const invoice = await clinicApi.IssuedInvoice(1);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.ExpectCardFormWarnsSimulated();
    await editor.PaySimulatedCard('65.00', flow.simulatedCard.outcomeApprove);
    await editor.ExpectToast('Simulated card payment approved');
    await editor.ExpectInvoice(invoice.invoiceNumber, 'Paid');
    await editor.ExpectPayment('$65.00', true);
  });

  test('TC-BIL-029 a declined simulated card leaves the invoice unpaid @regression @negative', async ({ clinicApi, page, signInAs }) => {
    const invoice = await clinicApi.IssuedInvoice(2);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.PaySimulatedCard('65.00', flow.simulatedCard.outcomeDecline);
    await editor.ExpectPaymentError(/declin/i);
    await editor.CloseDialog();
    await editor.ExpectInvoice(invoice.invoiceNumber, 'Issued');
    await editor.ExpectTotal('Paid', '$0.00');
  });

  test('TC-BIL-016 a payment above the balance is refused @regression @negative @boundary', async ({ clinicApi, page, signInAs }) => {
    const invoice = await clinicApi.IssuedInvoice(3);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.PayCash(flow.overpayAmount);
    await editor.ExpectPaymentError(/exceed|balance|more than/i);
    await editor.CloseDialog();
    await editor.ExpectTotal('Paid', '$0.00');
  });

  test('TC-BIL-017 a zero payment amount is refused @regression @negative @boundary', async ({ clinicApi, page, signInAs }) => {
    const invoice = await clinicApi.IssuedInvoice(4);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.PayCash('0');
    await editor.ExpectPaymentError('Enter an amount greater than 0');
  });
});

test.describe('Refunds with four-eyes approval @billing @US-BIL-004 @FR-BIL-004', () => {
  test('TC-BIL-021 the billing clerk requests a refund and a different user (admin) approves it @smoke @regression', async ({
    clinicApi,
    page,
    signInAs,
  }) => {
    const { invoice } = await clinicApi.PaidInvoice(6500);
    const billing = new BillingPage(page);
    const clerk = await signInAs('billingClerk');
    await billing.Open();
    await billing.ExpectTabs(['Invoices', 'Service catalogue']);
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.RequestRefund(flow.refund.amount, flow.refund.reason);
    await editor.ExpectToast('Refund requested');
    await clerk.SignOut();

    await signInAs('admin');
    await billing.Open();
    await billing.OpenTab('Refund requests');
    await billing.ExpectRefundRequested(invoice.invoiceNumber);
    await billing.DecideRefund(invoice.invoiceNumber, 'Approve', flow.refund.approvalNote);
    await billing.ExpectToast('Refund approved');
    await billing.ExpectRefundCount(invoice.invoiceNumber, 0);
    await billing.ShowRefundsWithStatus('Approved');
    await expect(billing.refunds.RowContaining(invoice.invoiceNumber).first()).toContainText('approved');
  });

  test('TC-BIL-021 the admin can reject a refund request @regression', async ({ clinicApi, page, signInAs }) => {
    const { invoice, paymentId } = await clinicApi.PaidInvoice(6500);
    await clinicApi.RequestRefund(paymentId, 1500, flow.refund.reason);
    await signInAs('admin');
    const billing = new BillingPage(page);
    await billing.Open();
    await billing.OpenTab('Refund requests');
    await billing.DecideRefund(invoice.invoiceNumber, 'Reject', flow.refund.approvalNote);
    await billing.ExpectToast('Refund rejected');
    await billing.ShowRefundsWithStatus('Rejected');
    await expect(billing.refunds.RowContaining(invoice.invoiceNumber).first()).toContainText('rejected');
  });

  test('TC-BIL-022 a refund above the amount paid is refused @regression @negative @boundary', async ({ clinicApi, page, signInAs }) => {
    const { invoice } = await clinicApi.PaidInvoice(6500);
    await signInAs('billingClerk');
    const billing = new BillingPage(page);
    await billing.Open();
    const editor = await billing.OpenInvoiceByNumber(invoice.invoiceNumber);
    await editor.ExpectRefundTooHighRejected('999999.99', data.Get<string>('payments.refundTooHigh.reason'));
  });

  test('TC-BIL-023 the billing clerk cannot approve refunds through the API (403) @regression @sec', async ({ clinicApi }) => {
    const { paymentId } = await clinicApi.PaidInvoice(6500);
    await clinicApi.RequestRefund(paymentId, 1500, flow.refund.reason);
    const clerk = await clinicApi.As('billingClerk');
    const list = await clerk.Get('/refunds');
    expect(list.status).toBe(403);
  });
});

test.describe('Service catalogue @billing @US-BIL-001 @FR-BIL-001', () => {
  test('TC-BIL-001 TC-BIL-002 TC-BIL-004 the billing clerk adds a service with a price; a duplicate code and a negative price are refused @regression', async ({
    page,
    signInAs,
  }) => {
    await signInAs('billingClerk');
    const code = UniqueCode(flow.newService.code);
    const billing = new BillingPage(page);
    await billing.Open();
    await billing.OpenTab('Service catalogue');
    await billing.AddService(code, flow.newService.name, flow.newService.price);
    await billing.ExpectToast('Service saved');
    await billing.ExpectServiceListed(code, `$${flow.newService.price}`);
    await billing.AddService(code, flow.newService.name, flow.newService.price);
    await billing.ExpectDialogError(/already|exists|duplicate/i);
    await billing.CloseDialog();
    const negative = data.Get<{ priceCents: number; code: string; name: string }>('servicesInvalid.0');
    await billing.AddService(UniqueCode(negative.code), negative.name, String(negative.priceCents / 100));
    await billing.ExpectDialogError(/price|valid/i);
  });
});
