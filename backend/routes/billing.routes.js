import { Router } from 'express';
import { requireCaretaker, requireStaff } from '../controllers/SmartChildrenMain.js';
import * as billing from '../services/BillingService.js';

export const staffBilling = Router();
export const caretakerBilling = Router();

const bills = '/children/:firstName/:lastName/bills';
const bill = `${bills}/:billDate`;

staffBilling.get('/archived-billing', requireStaff, async ({ query }, res) => {
  res.json(await billing.archivedBilling(query.name));
});
staffBilling.get(bills, requireStaff, async ({ params }, res) => {
  res.json(await billing.getLedger(params.firstName, params.lastName));
});
staffBilling.post(bills, requireStaff, async ({ params, body }, res) => {
  res.status(201).json(await billing.createBill(params.firstName, params.lastName, body));
});
staffBilling.patch(bill, requireStaff, async ({ params, body }, res) => {
  res.json(await billing.updateBill(params.firstName, params.lastName, params.billDate, body));
});
staffBilling.post(`${bill}/payments/:paidOn/corrections`, requireStaff, async ({ params, user, body }, res) => {
  res.status(201).json(await billing.correctReceipt(
    params.firstName, params.lastName, params.billDate, params.paidOn, user.username, body));
});
caretakerBilling.get(bills, requireCaretaker, async ({ params, user }, res) => {
  res.json(await billing.getLedger(params.firstName, params.lastName, user.username));
});
caretakerBilling.get('/billing-summary', requireCaretaker, async ({ user }, res) => {
  res.json(await billing.getCaretakerBillingSummary(user.username));
});
caretakerBilling.post(`${bill}/payments`, requireCaretaker, async ({ params, user, body }, res) => {
  res.status(201).json(await billing.recordPayment(params.firstName, params.lastName, params.billDate, user.username, body));
});
