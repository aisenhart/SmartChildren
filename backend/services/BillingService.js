import { pool } from '../db.js';
import { inTransaction } from '../repositories/DBInterfaceChildren.js';
import { httpError } from './AccountService.js';

const sqlDateTime = '%Y-%m-%d %H:%i:%s';

function toCents(value, field, allowZero = false) {
  if (!['string', 'number'].includes(typeof value) || !/^\d{1,10}(?:\.\d{1,2})?$/.test(String(value))) {
    throw httpError(400, `${field} must be a dollar amount with up to two decimal places`);
  }
  const cents = Math.round(Number(value) * 100);
  if (!allowZero && !cents) throw httpError(400, `${field} must be greater than zero`);
  return cents;
}

function validateDueDate(value) {
  const parsed = new Date(`${value}T00:00:00Z`);
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) ||
      Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw httpError(400, 'Enter a valid due date in YYYY-MM-DD format');
  }
  return value;
}

function validateBillKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(value)) {
    throw httpError(400, 'Invalid bill identifier');
  }
  validateDueDate(value.slice(0, 10));
}

function authorizeTestCard({ nameOnCard, cardNumber, cvv, expiry }) {
  if (typeof nameOnCard !== 'string' || !/^[\p{L}\p{M} .'-]{2,100}$/u.test(nameOnCard.trim()) ||
      !/\p{L}/u.test(nameOnCard) || typeof cvv !== 'string' || !/^\d{3,4}$/.test(cvv)) {
    throw httpError(400, 'Enter a cardholder name and a valid security code');
  }
  const match = typeof expiry === 'string' && /^(0[1-9]|1[012])\/(\d{2})$/.exec(expiry);
  if (!match || Date.UTC(2000 + Number(match[2]), Number(match[1]), 1) <= Date.now()) {
    throw httpError(400, 'Enter a current expiration date in MM/YY format');
  }
  const digits = typeof cardNumber === 'string' && cardNumber.replaceAll(' ', '');
  if (digits === '4000000000000002') throw httpError(402, 'The test card was declined');
  if (digits !== '4242424242424242') throw httpError(400, 'Use a supported test card for this simulated payment');
}

async function findChild(db, firstName, lastName, lock, caretakerUsername) {
  const [[row]] = await db.execute(
    `SELECT FirstName, LastName FROM CHILD WHERE FirstName = ? AND LastName = ?${lock || caretakerUsername ? ' AND IsArchived = FALSE' : ''}${lock ? ' FOR UPDATE' : ''}`,
    [firstName, lastName]);
  if (!row) throw httpError(caretakerUsername ? 403 : 404, caretakerUsername ? 'Primary caretaker access required' : 'Active child was not found');
  return [row.FirstName, row.LastName];
}

async function primaryCaretaker(db, childKey, username, lock) {
  const [rows] = await db.execute(
    `SELECT cp.FirstName, cp.LastName
     FROM CHILD_CARETAKER cc
     JOIN CARETAKER_PROFILE cp ON cp.FirstName = cc.CaretakerFirstName AND cp.LastName = cc.CaretakerLastName
     JOIN USER_ACCOUNT a ON a.Username = cp.Username AND a.Role = 'Caretaker' AND a.IsArchived = FALSE
     WHERE cc.ChildFirstName = ? AND cc.ChildLastName = ? AND cc.IsPrimaryCaretaker = TRUE
       AND cc.IsArchived = FALSE AND cp.IsArchived = FALSE${username ? ' AND cp.Username = ?' : ''}${lock ? ' FOR UPDATE' : ''}`,
    username ? [...childKey, username] : childKey);
  if (rows.length !== 1) {
    if (username) throw httpError(403, 'Primary caretaker access required');
    throw httpError(409, 'A single active primary caretaker is required to issue a bill');
  }
  return [rows[0].FirstName, rows[0].LastName];
}

// Each bill belongs to the family stored when staff issued it. Enrollment can change later.
async function ledger(db, childKey, family) {
  const [rows] = await db.execute(
    `SELECT DATE_FORMAT(b.BillDate, '${sqlDateTime}') AS BillKey, DATE_FORMAT(b.DueOn, '%Y-%m-%d') AS DueOn,
            b.AmountDue, b.PrimaryFirstName, b.PrimaryLastName, DATE_FORMAT(p.PaidOn, '${sqlDateTime}') AS PaidOn,
            p.AmountPaid
     FROM BILL b LEFT JOIN PAYMENT p USING (ChildFirstName, ChildLastName, BillDate)
     WHERE b.ChildFirstName = ? AND b.ChildLastName = ?${family ? ' AND b.PrimaryFirstName = ? AND b.PrimaryLastName = ?' : ''}
     ORDER BY b.DueOn, b.BillDate, p.PaidOn`, [...childKey, ...(family || [])]);

  const [adjustments] = await db.execute(
    `SELECT DATE_FORMAT(x.BillDate, '${sqlDateTime}') AS BillKey, DATE_FORMAT(x.PaidOn, '${sqlDateTime}') AS PaidOn,
            DATE_FORMAT(x.AdjustedOn, '%Y-%m-%d %H:%i:%s.%f') AS AdjustedOn, x.AmountDelta, x.Reason, x.StaffUsername
     FROM PAYMENT_ADJUSTMENT x JOIN BILL b USING (ChildFirstName, ChildLastName, BillDate)
     WHERE b.ChildFirstName = ? AND b.ChildLastName = ?${family ? ' AND b.PrimaryFirstName = ? AND b.PrimaryLastName = ?' : ''}
     ORDER BY x.AdjustedOn`, [...childKey, ...(family || [])]);
  return calculateLedger(rows, adjustments, !family);
}

const cents = (value) => Math.round(Number(value) * 100);

// Rows are ordered by the bill due date and bill key, then the installment date.
export function calculateLedger(rows, adjustments = [], staffView = false) {
  const adjustmentsByReceipt = new Map();
  for (const adjustment of adjustments) {
    const key = JSON.stringify([adjustment.BillKey, adjustment.PaidOn]);
    if (!adjustmentsByReceipt.has(key)) adjustmentsByReceipt.set(key, []);
    adjustmentsByReceipt.get(key).push({
      adjustedOn: adjustment.AdjustedOn, amountDelta: Number(adjustment.AmountDelta),
      ...(staffView ? { reason: adjustment.Reason, staffUsername: adjustment.StaffUsername } : {}),
    });
  }
  const records = new Map();
  const families = new Map();
  let totalPaid = 0;
  let totalDue = 0;
  let lastPaidOn = null;
  for (const row of rows) {
    let bill = records.get(row.BillKey);
    if (!bill) {
      bill = {
        paymentId: row.BillKey, dueOn: row.DueOn, paidOn: null, amountDue: Number(row.AmountDue),
        amountPaid: 0, paymentEvents: [], creditApplied: 0,
        primaryCaretaker: { firstName: row.PrimaryFirstName, lastName: row.PrimaryLastName },
      };
      const familyKey = JSON.stringify([row.PrimaryFirstName, row.PrimaryLastName]);
      if (!families.has(familyKey)) families.set(familyKey, []);
      families.get(familyKey).push(bill);
      totalDue += cents(bill.amountDue);
      records.set(row.BillKey, bill);
    }
    if (row.PaidOn) {
      const receiptChanges = adjustmentsByReceipt.get(JSON.stringify([row.BillKey, row.PaidOn])) || [];
      const effective = receiptChanges.reduce((sum, entry) => sum + cents(entry.amountDelta), cents(row.AmountPaid));
      totalPaid += effective;
      bill.amountPaid = (cents(bill.amountPaid) + effective) / 100;
      bill.paidOn = row.PaidOn;
      if (!lastPaidOn || row.PaidOn > lastPaidOn) lastPaidOn = row.PaidOn;
      bill.paymentEvents.push({
        amountPaid: effective / 100, recordedAmount: Number(row.AmountPaid), adjustments: receiptChanges,
        paidOn: row.PaidOn, paidBy: `${row.PrimaryFirstName} ${row.PrimaryLastName}`, paymentMethod: 'Recorded payment',
      });
    }
  }

  let outstanding = 0;
  let unappliedCredit = 0;
  for (const bills of families.values()) {
    let running = 0;
    const creditSources = [];
    for (const bill of bills) {
      const net = cents(bill.amountDue) - cents(bill.amountPaid);
      running += net;
      bill.runningBalance = running / 100;
      if (net < 0) {
        creditSources.push({
          amountRemaining: -net,
          paymentId: bill.paymentId,
          dueOn: bill.dueOn,
          paidOn: bill.paidOn,
        });
      }
    }
    // Keep the original receipts on their bills and apply excess to the oldest unpaid bill first.
    for (const bill of bills) {
      const unpaid = Math.max(0, cents(bill.amountDue) - cents(bill.amountPaid));
      let unpaidRemaining = unpaid;
      let applied = 0;
      bill.creditSources = [];
      for (const source of creditSources) {
        if (unpaidRemaining === 0) break;
        const sourceApplied = Math.min(unpaidRemaining, source.amountRemaining);
        if (sourceApplied === 0) continue;
        source.amountRemaining -= sourceApplied;
        unpaidRemaining -= sourceApplied;
        applied += sourceApplied;
        bill.creditSources.push({
          amount: sourceApplied / 100,
          paymentId: source.paymentId,
          dueOn: source.dueOn,
          paidOn: source.paidOn,
        });
      }
      bill.creditApplied = applied / 100;
      bill.balanceToBePaid = unpaidRemaining / 100;
      outstanding += unpaidRemaining;
    }
    unappliedCredit += creditSources.reduce((sum, source) => sum + source.amountRemaining, 0);
  }
  const paymentHistory = [...records.values()];
  return {
    paymentHistory, amountDue: totalDue / 100, amountPaid: totalPaid / 100,
    balanceToBePaid: outstanding / 100, availableCredit: unappliedCredit / 100, paidOn: lastPaidOn,
    dueOn: paymentHistory.find((bill) => bill.balanceToBePaid > 0)?.dueOn || null,
  };
}

export async function getCaretakerBillingSummary(username) {
  const [rows] = await pool.execute(
    `SELECT ch.FirstName AS firstName, ch.LastName AS lastName,
            COALESCE(SUM(b.AmountDue - COALESCE((
              SELECT SUM(p.AmountPaid) FROM PAYMENT p
              WHERE p.ChildFirstName = b.ChildFirstName AND p.ChildLastName = b.ChildLastName AND p.BillDate = b.BillDate
            ), 0) - COALESCE((
              SELECT SUM(x.AmountDelta) FROM PAYMENT_ADJUSTMENT x
              WHERE x.ChildFirstName = b.ChildFirstName AND x.ChildLastName = b.ChildLastName AND x.BillDate = b.BillDate
            ), 0)), 0) AS net
     FROM CARETAKER_PROFILE cp
     JOIN USER_ACCOUNT a ON a.Username = cp.Username AND a.Role = 'Caretaker' AND a.IsArchived = FALSE
     JOIN CHILD_CARETAKER cc ON cc.CaretakerFirstName = cp.FirstName AND cc.CaretakerLastName = cp.LastName
     JOIN CHILD ch ON ch.FirstName = cc.ChildFirstName AND ch.LastName = cc.ChildLastName
     LEFT JOIN BILL b ON b.ChildFirstName = ch.FirstName AND b.ChildLastName = ch.LastName
       AND b.PrimaryFirstName = cp.FirstName AND b.PrimaryLastName = cp.LastName
     WHERE cp.Username = ? AND cp.IsArchived = FALSE AND cc.IsPrimaryCaretaker = TRUE
       AND cc.IsArchived = FALSE AND ch.IsArchived = FALSE
     GROUP BY ch.FirstName, ch.LastName`, [username]);
  return rows.map(({ firstName, lastName, net }) => ({
    firstName, lastName, balanceToBePaid: Math.max(0, Number(net)), availableCredit: Math.max(0, -Number(net)),
  }));
}

export async function archivedBilling(name = '') {
  if (typeof name !== 'string' || name.length > 101) throw httpError(400, 'Enter a child name up to 101 characters');
  const [children] = await pool.execute(
    `SELECT ch.FirstName AS firstName, ch.LastName AS lastName, DATE_FORMAT(ch.WithdrawnOn, '%Y-%m-%d') AS withdrawnOn
     FROM CHILD ch WHERE ch.IsArchived = TRUE AND LOCATE(?, CONCAT(ch.FirstName, ' ', ch.LastName)) > 0
       AND EXISTS (SELECT 1 FROM BILL b WHERE b.ChildFirstName = ch.FirstName AND b.ChildLastName = ch.LastName)
     ORDER BY ch.LastName, ch.FirstName`, [name.trim()]);
  return children;
}

export function getLedger(firstName, lastName, username) {
  return inTransaction(async (db) => {
    const child = await findChild(db, firstName, lastName, false, username);
    const family = username ? await primaryCaretaker(db, child, username, false) : null;
    return ledger(db, child, family);
  });
}

// BILL and PAYMENT keys have one-second precision in the existing schema.
async function insertTimedRecord(db, sql, params, description) {
  try {
    await db.execute(sql, params);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw httpError(409, `Another ${description} was recorded in the same second. Wait one second and try again`);
    }
    throw error;
  }
}

export function createBill(firstName, lastName, data) {
  const dueOn = validateDueDate(data?.dueOn);
  const amount = toCents(data?.amountDue, 'Amount due');
  return inTransaction(async (db) => {
    const child = await findChild(db, firstName, lastName, true);
    const family = await primaryCaretaker(db, child, null, true);
    await insertTimedRecord(db,
      `INSERT INTO BILL (ChildFirstName, ChildLastName, PrimaryFirstName, PrimaryLastName, BillDate, DueOn, AmountDue)
       VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?)`, [...child, ...family, dueOn, amount / 100], 'bill');
    return ledger(db, child);
  });
}

function findBill(summary, billDate) {
  const bill = summary.paymentHistory.find((record) => record.paymentId === billDate);
  if (!bill) throw httpError(404, 'Bill was not found');
  return bill;
}

export function updateBill(firstName, lastName, billDate, data) {
  validateBillKey(billDate);
  const dueOn = validateDueDate(data?.dueOn);
  const amount = toCents(data?.amountDue, 'Amount due');
  return inTransaction(async (db) => {
    const child = await findChild(db, firstName, lastName, true);
    const bill = findBill(await ledger(db, child), billDate);
    if (bill.balanceToBePaid === 0) throw httpError(409, 'A fully paid bill cannot be changed');
    if (amount < cents(bill.amountPaid)) throw httpError(409, 'Amount due cannot be less than payments already recorded');
    await db.execute(
      'UPDATE BILL SET DueOn = ?, AmountDue = ? WHERE ChildFirstName = ? AND ChildLastName = ? AND BillDate = ?',
      [dueOn, amount / 100, ...child, billDate]);
    return ledger(db, child);
  });
}

export function recordPayment(firstName, lastName, billDate, username, data) {
  validateBillKey(billDate);
  const amount = toCents(data?.amountPaid, 'Amount paid');
  const expected = toCents(data?.expectedAmountPaid, 'Previously paid amount', true);
  return inTransaction(async (db) => {
    const child = await findChild(db, firstName, lastName, true, username);
    const family = await primaryCaretaker(db, child, username, true);
    const bill = findBill(await ledger(db, child, family), billDate);
    if (expected !== cents(bill.amountPaid)) throw httpError(409, 'Payments have changed. Refresh the bill before paying');
    if (amount > cents(bill.balanceToBePaid)) throw httpError(409, 'Payment exceeds the remaining balance');
    authorizeTestCard(data);
    await insertTimedRecord(db,
      `INSERT INTO PAYMENT (ChildFirstName, ChildLastName, BillDate, PaidOn, AmountPaid)
       VALUES (?, ?, ?, UTC_TIMESTAMP(), ?)`, [...child, billDate, amount / 100], 'payment');
    return ledger(db, child, family);
  });
}

export function correctReceipt(firstName, lastName, billDate, paidOn, staffUsername, data) {
  validateBillKey(billDate);
  validateBillKey(paidOn);
  const corrected = toCents(data?.correctedAmount, 'Corrected receipt amount', true);
  const expected = toCents(data?.expectedAmountPaid, 'Previously recorded amount', true);
  const reason = typeof data?.reason === 'string' ? data.reason.trim() : '';
  if (!reason || reason.length > 255) throw httpError(400, 'Enter a correction reason of up to 255 characters');

  return inTransaction(async (db) => {
    const child = await findChild(db, firstName, lastName, true);
    const bill = findBill(await ledger(db, child), billDate);
    const receipt = bill.paymentEvents.find((event) => event.paidOn === paidOn);
    if (!receipt) throw httpError(404, 'The selected payment was not found');
    if (cents(receipt.amountPaid) !== expected) throw httpError(409, 'This payment has changed. Review it before correcting it');
    if (corrected === expected) throw httpError(400, 'Enter a different receipt amount');
    await insertTimedRecord(db,
      `INSERT INTO PAYMENT_ADJUSTMENT (ChildFirstName, ChildLastName, BillDate, PaidOn, AmountDelta, Reason, StaffUsername)
       VALUES (?, ?, ?, ?, ?, ?, ?)`, [...child, billDate, paidOn, (corrected - expected) / 100, reason, staffUsername], 'correction');
    return ledger(db, child);
  });
}
