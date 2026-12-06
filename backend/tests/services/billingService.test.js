import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { pool } from '../../db.js';
import { archivedBilling, calculateLedger, correctReceipt, createBill, getCaretakerBillingSummary, getLedger, recordPayment, updateBill } from '../../services/BillingService.js';

const child = ['Leo', 'Rivera'];
const owner = ['Jordan', 'Rivera'];
const billDate = '2026-10-01 00:00:00';
const user = 'jrivera44';
const card = {
  nameOnCard: 'Jordan Rivera', cardNumber: '4242 4242 4242 4242', expiry: '12/99', cvv: '123',
  amountPaid: '12.25', expectedAmountPaid: '40.00',
};

function mockTransaction(t, { family = owner, billOwner = owner, paid = '40.00', rows, adjustments = [], archived = false, collision = false } = {}) {
  const writes = [];
  const events = [];
  const connection = {
    beginTransaction: async () => events.push('begin'),
    commit: async () => events.push('commit'),
    rollback: async () => events.push('rollback'),
    release: () => events.push('release'),
    async execute(sql, args) {
      if (sql.startsWith('SELECT FirstName, LastName FROM CHILD')) {
        assert.deepEqual(args, child);
        return [archived && sql.includes('IsArchived = FALSE') ? [] : [{ FirstName: child[0], LastName: child[1] }]];
      }
      if (sql.startsWith('SELECT cp.FirstName')) {
        assert.deepEqual(args.slice(0, 2), child);
        assert.match(sql, /IsPrimaryCaretaker = TRUE/);
        if (args.length > 2) assert.equal(args[2], user);
        return [family ? [{ FirstName: family[0], LastName: family[1] }] : []];
      }
      if (sql.includes('FROM PAYMENT_ADJUSTMENT x JOIN BILL')) {
        return [adjustments];
      }
      if (sql.startsWith('SELECT DATE_FORMAT')) {
        const records = rows || [{
          BillKey: billDate, DueOn: '2027-01-01', AmountDue: '100.00', PaidOn: '2026-10-02 00:00:00',
          AmountPaid: paid, PrimaryFirstName: billOwner[0], PrimaryLastName: billOwner[1],
        }];
        if (args.length <= 2) return [records];
        assert.match(sql, /AND b.PrimaryFirstName = \? AND b.PrimaryLastName = \?/);
        return [records.filter((row) => row.PrimaryFirstName === args[2] && row.PrimaryLastName === args[3])];
      }
      if (/^(INSERT|UPDATE)/.test(sql)) {
        if (collision) throw Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' });
        writes.push({ sql, args });
        return [{ affectedRows: 1 }];
      }
      throw new Error('Unexpected billing query');
    },
  };
  t.mock.method(pool, 'getConnection', async () => connection);
  return { writes, events };
}

test('caretaker ledger preserves installments and applies overpayments to the next bill without modifying original installments', async (t) => {
  const base = { BillKey: billDate, DueOn: '2026-10-15', AmountDue: '10.30', PrimaryFirstName: 'Jordan', PrimaryLastName: 'Rivera' };
  mockTransaction(t, { rows: [
    { ...base, PaidOn: '2026-10-02 00:00:00', AmountPaid: '0.10' },
    { ...base, PaidOn: '2026-10-03 00:00:00', AmountPaid: '10.50' },
    { ...base, BillKey: '2026-11-01 00:00:00', AmountDue: '20.10', PaidOn: null, AmountPaid: null },
  ] });
  const ledger = await getLedger(...child, user);
  assert.equal(ledger.amountDue, 30.4);
  assert.equal(ledger.amountPaid, 10.6);
  assert.equal(ledger.balanceToBePaid, 19.8);
  assert.equal(ledger.paymentHistory[1].creditApplied, 0.3);
  assert.equal(ledger.paymentHistory[0].runningBalance, -0.3);
  const [first] = ledger.paymentHistory;
  assert.equal(first.balanceToBePaid, 0);
  assert.equal(first.paymentId, billDate);
  assert.deepEqual(first.paymentEvents.map((event) => event.amountPaid), [0.1, 10.5]);
  assert.deepEqual(ledger.paymentHistory[1].creditSources, [{
    amount: 0.3, paymentId: billDate, dueOn: '2026-10-15', paidOn: '2026-10-03 00:00:00',
  }]);
});

test('caretaker dashboard sums each owned bill once and includes children without open bills', async (t) => {
  t.mock.method(pool, 'execute', async (sql, args) => {
    assert.deepEqual(args, [user]);
    assert.match(sql, /LEFT JOIN BILL/);
    assert.match(sql, /b.PrimaryFirstName = cp.FirstName AND b.PrimaryLastName = cp.LastName/);
    assert.match(sql, /SUM\(b.AmountDue - COALESCE/);
    return [[{ firstName: 'Leo', lastName: 'Rivera', net: '12.30' }]];
  });
  assert.deepEqual(await getCaretakerBillingSummary(user), [{ firstName: 'Leo', lastName: 'Rivera', balanceToBePaid: 12.3, availableCredit: 0 }]);
});

test('creating and editing bills preserves the original key, family and all recorded installments', async (t) => {
  const { writes } = mockTransaction(t);
  await createBill(...child, { amountDue: '50.12', dueOn: '2027-01-01' });
  assert.deepEqual(writes[0].args, [...child, ...owner, '2027-01-01', 50.12]);
  await updateBill(...child, billDate, { amountDue: 41, dueOn: '2027-02-01' });
  assert.deepEqual(writes[1].args, ['2027-02-01', 41, ...child, billDate]);
  assert.match(writes[1].sql, /UPDATE BILL SET DueOn = \?, AmountDue = \? WHERE/);
  await assert.rejects(updateBill(...child, billDate, { amountDue: 30, dueOn: '2027-02-02' }), { status: 409 });
  assert.equal(writes.length, 2);
  assert.throws(() => createBill(...child, { amountDue: '2.999', dueOn: '2027-01-01' }), { status: 400 });
  assert.throws(() => createBill(...child, { amountDue: 2, dueOn: '2027-02-30' }), { status: 400 });
});

test('fully paid bills are locked', async (t) => {
  const { writes } = mockTransaction(t, { paid: '100.00' });
  await assert.rejects(updateBill(...child, billDate, { amountDue: 150, dueOn: '2027-01-01' }), { status: 409 });
  assert.equal(writes.length, 0);
});

test('successful simulated payment stores only the bill, date, and amount', async (t) => {
  const { writes, events } = mockTransaction(t);
  await recordPayment(...child, billDate, user, card);
  assert.deepEqual(writes[0].args, [...child, billDate, 12.25]);
  assert.deepEqual(events, ['begin', 'commit', 'release']);
});

test('rejects invalid attempts without leaving a recorded payment', async (t) => {
  const { writes, events } = mockTransaction(t);
  for (const [change, status] of [
    [{ expectedAmountPaid: 0 }, 409], [{ amountPaid: '60.01' }, 409],
    [{ cardNumber: '4000000000000002' }, 402], [{ cardNumber: '1111111111111111' }, 400],
    [{ expiry: '01/10' }, 400], [{ nameOnCard: '123' }, 400], [{ cvv: 'A12' }, 400],
  ]) await assert.rejects(recordPayment(...child, billDate, user, { ...card, ...change }), { status });
  assert.equal(writes.length, 0);
  assert.equal(events.filter((event) => event === 'commit').length, 0);
});

test('current child access does not grant access to an earlier family bill', async (t) => {
  const { writes } = mockTransaction(t, { billOwner: ['Previous', 'Caretaker'] });
  await assert.rejects(recordPayment(...child, billDate, user, card), { status: 404 });
  assert.equal(writes.length, 0);
});

test('secondary caretakers cannot see or pay a ledger', async (t) => {
  const { writes } = mockTransaction(t, { family: null });
  await assert.rejects(getLedger(...child, user), { status: 403 });
  await assert.rejects(recordPayment(...child, billDate, user, card), { status: 403 });
  assert.equal(writes.length, 0);
});

test('second-resolution timestamp conflicts roll back and allow a retry', async (t) => {
  const { writes, events } = mockTransaction(t, { collision: true });
  await assert.rejects(recordPayment(...child, billDate, user, card), { status: 409, message: /Wait one second/ });
  await assert.rejects(createBill(...child, { amountDue: 10, dueOn: '2027-01-01' }), { status: 409 });
  assert.equal(writes.length, 0);
  assert.equal(events.filter((event) => event === 'rollback').length, 2);
});

test('credit from a different responsible family cannot reduce this family’s bills', () => {
  const source = { BillKey: billDate, DueOn: '2026-10-15', AmountDue: 10, PaidOn: '2026-10-01 12:00:00', AmountPaid: 20,
    PrimaryFirstName: 'Old', PrimaryLastName: 'Family' };
  const ledger = calculateLedger([
    source, { ...source, BillKey: '2026-11-01 00:00:00', DueOn: '2026-11-15', PaidOn: null, AmountPaid: 0,
      PrimaryFirstName: 'New', PrimaryLastName: 'Family' },
  ]);
  assert.equal(ledger.balanceToBePaid, 10);
  assert.equal(ledger.availableCredit, 10);
  assert.deepEqual(ledger.paymentHistory.map((bill) => bill.creditApplied), [0, 0]);
});

test('server allows collection of only the bill balance remaining after allocated family credit', async (t) => {
  const current = { BillKey: billDate, DueOn: '2026-10-15', AmountDue: 100, PaidOn: '2026-10-03 00:00:00', AmountPaid: 40,
    PrimaryFirstName: owner[0], PrimaryLastName: owner[1] };
  const { writes } = mockTransaction(t, { rows: [
    { ...current, BillKey: '2026-09-01 00:00:00', DueOn: '2026-09-15', AmountDue: 50, AmountPaid: 100 }, current,
  ] });
  await assert.rejects(recordPayment(...child, billDate, user, { ...card, amountPaid: '11.00' }), { status: 409 });
  await recordPayment(...child, billDate, user, { ...card, amountPaid: '10.00' });
  assert.equal(writes.length, 1);
});

test('corrections preserve the posted receipt and earlier corrections, with the staff audit trail', async (t) => {
  const paidOn = '2026-10-02 00:00:00';
  const adjustments = [{ BillKey: billDate, PaidOn: paidOn, AdjustedOn: '2026-10-20 12:30:00.000100',
    AmountDelta: '-5.00', Reason: 'Receipt total confirmed', StaffUsername: 'staff10' }];
  const { writes } = mockTransaction(t, { adjustments });
  const ledger = await getLedger(...child);
  const event = ledger.paymentHistory[0].paymentEvents[0];
  assert.equal(ledger.amountPaid, 35);
  assert.equal(event.recordedAmount, 40);
  assert.equal(event.adjustments[0].staffUsername, 'staff10');
  const familyLedger = await getLedger(...child, user);
  assert.equal(familyLedger.paymentHistory[0].paymentEvents[0].adjustments[0].reason, undefined);
  const data = { expectedAmountPaid: '35.00', correctedAmount: '30.00', reason: 'Duplicate cash entry' };
  await correctReceipt(...child, billDate, paidOn, 'staff11', data);
  assert.equal(writes.length, 1);
  assert.match(writes[0].sql, /^INSERT INTO PAYMENT_ADJUSTMENT/);
  assert.deepEqual(writes[0].args, [...child, billDate, paidOn, -5, data.reason, 'staff11']);
  await assert.rejects(correctReceipt(...child, billDate, paidOn, 'staff11', { ...data, expectedAmountPaid: 40 }), { status: 409 });
  assert.throws(() => correctReceipt(...child, billDate, paidOn, 'staff11', { ...data, correctedAmount: -1 }), { status: 400 });
  assert.throws(() => correctReceipt(...child, billDate, paidOn, 'staff11', { ...data, reason: '' }), { status: 400 });
});

test('archived children retain staff read access only; withdrawals cannot receive payments or edits', async (t) => {
  mockTransaction(t, { archived: true });
  assert.equal((await getLedger(...child)).amountPaid, 40);
  await assert.rejects(getLedger(...child, user), { status: 403 });
  await assert.rejects(recordPayment(...child, billDate, user, card), { status: 403 });
  await assert.rejects(createBill(...child, { dueOn: '2027-01-01', amountDue: 5 }), { status: 404 });
  await assert.rejects(correctReceipt(...child, billDate, '2026-10-02 00:00:00', 'staff11', {
    correctedAmount: 5, expectedAmountPaid: 40, reason: 'Correction',
  }), { status: 404 });
  t.mock.method(pool, 'execute', async (sql, args) => {
    assert.match(sql, /ch.IsArchived = TRUE/);
    assert.match(sql, /EXISTS \(SELECT 1 FROM BILL/);
    assert.deepEqual(args, ['Riv']);
    return [[{ firstName: 'Leo', lastName: 'Rivera', withdrawnOn: '2027-01-01' }]];
  });
  assert.equal((await archivedBilling('Riv')).length, 1);
});

test('caretaker summary shows an available credit for a child with a negative balance', async (t) => {
  t.mock.method(pool, 'execute', async () => {
    return [[{ firstName: 'Leo', lastName: 'Rivera', net: '-10.00' }]];
  });
  assert.deepEqual(await getCaretakerBillingSummary(user), [{ firstName: 'Leo', lastName: 'Rivera', balanceToBePaid: 0, availableCredit: 10 }]);
});

test('workbook fixture reconciles every child to the source charges and receipts', () => {
  const workbook = JSON.parse(readFileSync(new URL('../../../database/seed-data.json', import.meta.url), 'utf8'));
  let charged = 0;
  let paid = 0;
  let due = 0;
  for (const [first, last, , primaryFirst, primaryLast] of workbook.children) {
    const rows = workbook.billing.filter(([f, l]) => f === first && l === last)
      .map(([, , dueOn, amount, paidOn, receipt]) => ({
        BillKey: dueOn + ' 00:00:00', DueOn: dueOn, AmountDue: amount, PaidOn: paidOn, AmountPaid: receipt,
        PrimaryFirstName: primaryFirst, PrimaryLastName: primaryLast,
      }));
    const ledger = calculateLedger(rows);
    let running = 0;
    rows.forEach((row, index) => {
      running += row.AmountDue - (row.AmountPaid || 0);
      assert.equal(ledger.paymentHistory[index].runningBalance, running);
    });
    assert.equal(ledger.balanceToBePaid, Math.max(0, running));
    assert.equal(ledger.availableCredit, Math.max(0, -running));
    charged += ledger.amountDue;
    paid += ledger.amountPaid;
    due += ledger.balanceToBePaid;
  }
  assert.deepEqual({ charged, paid, due }, { charged: 37550, paid: 29775, due: 7775 });
});
