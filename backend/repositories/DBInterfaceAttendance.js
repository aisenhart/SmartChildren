import { pool } from '../db.js';
import { inTransaction } from './DBInterfaceChildren.js';

function conflict(message) {
  return Object.assign(new Error(message), { status: 409 });
}

const visitSelect = `SELECT a.ChildFirstName, a.ChildLastName,
  DATE_FORMAT(a.DroppedOffAt, '%Y-%m-%dT%H:%i:%s') AS droppedOffAt,
  DATE_FORMAT(a.PickedUpAt, '%Y-%m-%dT%H:%i:%s') AS pickedUpAt,
  a.DropoffCaretakerFirstName, a.DropoffCaretakerLastName,
  a.PickupCaretakerFirstName, a.PickupCaretakerLastName,
  DATE_FORMAT(ch.DateOfBirth, '%Y-%m-%d') AS dateOfBirth, ch.IsArchived
  FROM ATTENDANCE a JOIN CHILD ch
    ON ch.FirstName = a.ChildFirstName AND ch.LastName = a.ChildLastName`;

function mapVisit(row) {
  return {
    droppedOffAt: row.droppedOffAt,
    droppedOffBy: { firstName: row.DropoffCaretakerFirstName, lastName: row.DropoffCaretakerLastName },
    pickedUpAt: row.pickedUpAt,
    pickedUpBy: row.pickedUpAt ? { firstName: row.PickupCaretakerFirstName, lastName: row.PickupCaretakerLastName } : null,
  };
}

export async function getChildAttendance(firstName, lastName, caretakerUsername) {
  const conditions = ['a.ChildFirstName = ?', 'a.ChildLastName = ?'];
  const params = [firstName, lastName];
  if (caretakerUsername !== undefined) {
    conditions.push(`ch.IsArchived = FALSE AND EXISTS (
      SELECT 1 FROM CHILD_CARETAKER link JOIN CARETAKER_PROFILE person
        ON person.FirstName = link.CaretakerFirstName AND person.LastName = link.CaretakerLastName
      WHERE link.ChildFirstName = ch.FirstName AND link.ChildLastName = ch.LastName
        AND link.IsPrimaryCaretaker = TRUE AND link.IsArchived = FALSE
        AND person.Username = ? AND person.IsArchived = FALSE)`);
    params.push(caretakerUsername);
  }
  const [rows] = await pool.execute(`${visitSelect} WHERE ${conditions.join(' AND ')} ORDER BY a.DroppedOffAt`, params);
  return rows.map(mapVisit);
}

export async function readFacilityDate() {
  const [[row]] = await pool.execute("SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today");
  return row.today;
}

export async function listVisits({ date, name, past = false }) {
  const conditions = [];
  const params = [];
  if (date) {
    conditions.push('a.DroppedOffAt < DATE_ADD(?, INTERVAL 1 DAY)', '(a.PickedUpAt >= ? OR a.PickedUpAt IS NULL)');
    params.push(date, date);
  }
  if (past) conditions.push('a.DroppedOffAt < CURRENT_DATE');
  if (name) {
    conditions.push("LOCATE(?, CONCAT(a.ChildFirstName, ' ', a.ChildLastName)) > 0");
    params.push(name);
  }
  const [rows] = await pool.execute(`${visitSelect} WHERE ${conditions.join(' AND ')} ORDER BY a.DroppedOffAt ${past ? 'DESC' : 'ASC'}`, params);
  return rows.map((row) => ({
    child: {
      firstName: row.ChildFirstName, lastName: row.ChildLastName, dateOfBirth: row.dateOfBirth,
      childId: JSON.stringify([row.ChildFirstName, row.ChildLastName]), isArchived: !!row.IsArchived,
    },
    visit: mapVisit(row),
  }));
}

export function saveVisit({ firstName, lastName, caretaker, action, date, expectedDropoff }) {
  const child = [firstName, lastName];
  return inTransaction(async (connection) => {
    // Every attendance writer locks the child before checking or updating its visit.
    const [[enrolled]] = await connection.execute(
      "SELECT IsArchived, DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today FROM CHILD WHERE FirstName = ? AND LastName = ? FOR UPDATE",
      child);
    if (!enrolled || enrolled.IsArchived) {
      throw Object.assign(new Error('This child is not currently enrolled.'), { status: 404 });
    }
    if (enrolled.today !== date) throw conflict('The attendance date has changed. Refresh the roster and try again.');
    const contact = [caretaker.firstName, caretaker.lastName];
    const [[authorized]] = await connection.execute(
      `SELECT cc.CaretakerFirstName FROM CHILD_CARETAKER cc JOIN CARETAKER_PROFILE cp
         ON cp.FirstName = cc.CaretakerFirstName AND cp.LastName = cc.CaretakerLastName
       WHERE cc.ChildFirstName = ? AND cc.ChildLastName = ?
         AND cc.CaretakerFirstName = ? AND cc.CaretakerLastName = ?
         AND cc.IsArchived = FALSE AND cp.IsArchived = FALSE FOR UPDATE`, [...child, ...contact]);
    if (!authorized) {
      throw Object.assign(new Error('Select an active authorized caretaker for this child.'), { status: 403 });
    }
    const [open] = await connection.execute(
      `SELECT DATE_FORMAT(DroppedOffAt, '%Y-%m-%dT%H:%i:%s') AS droppedOffAt
       FROM ATTENDANCE WHERE ChildFirstName = ? AND ChildLastName = ? AND PickedUpAt IS NULL
       ORDER BY DroppedOffAt LIMIT 2 FOR UPDATE`, child);
    if (action === 'in') {
      if (open.length) throw conflict('This child is already checked in.');
      const [[previous]] = await connection.execute(
        `SELECT DATE_FORMAT(DroppedOffAt, '%Y-%m-%dT%H:%i:%s') AS droppedOffAt, PickedUpAt > NOW() AS futurePickup
         FROM ATTENDANCE WHERE ChildFirstName = ? AND ChildLastName = ? AND PickedUpAt >= CURRENT_DATE
         ORDER BY DroppedOffAt DESC LIMIT 1 FOR UPDATE`, child);
      if ((previous?.droppedOffAt ?? null) !== expectedDropoff) throw conflict('Attendance changed. Refresh the roster before checking in.');
      if (previous?.futurePickup) throw conflict('Check-in cannot precede the previous pickup.');
      try {
        await connection.execute(
          `INSERT INTO ATTENDANCE (ChildFirstName, ChildLastName, DroppedOffAt, DropoffCaretakerFirstName, DropoffCaretakerLastName)
           VALUES (?, ?, NOW(), ?, ?)`, [...child, ...contact]);
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') throw conflict('A check-in was already recorded at this time. Refresh the roster.');
        throw error;
      }
    } else {
      if (!open.length) throw conflict('This child is not checked in.');
      if (open.length !== 1 || open[0].droppedOffAt !== expectedDropoff) throw conflict('The open visit has changed. Refresh the roster before pickup.');
      const [result] = await connection.execute(
        `UPDATE ATTENDANCE SET PickedUpAt = NOW(), PickupCaretakerFirstName = ?, PickupCaretakerLastName = ?
         WHERE ChildFirstName = ? AND ChildLastName = ? AND PickedUpAt IS NULL AND DroppedOffAt = ? AND DroppedOffAt <= NOW()`,
        [...contact, ...child, expectedDropoff.replace('T', ' ')]);
      if (!result.affectedRows) throw conflict('Pickup cannot precede check-in.');
    }
  });
}
