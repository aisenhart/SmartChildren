import { pool } from '../db.js';

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function inTransaction(action) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await action(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function findActiveCaretaker(username) {
  const [[caretaker]] = await pool.execute(
    `SELECT c.FirstName, c.LastName, c.Email, c.Phone, c.MailingAddress
     FROM CARETAKER_PROFILE c
     JOIN USER_ACCOUNT a ON a.Username = c.Username
     WHERE c.Username = ? AND c.IsArchived = FALSE AND a.IsArchived = FALSE
       AND a.Role = 'Caretaker'`,
    [username]);
  return caretaker;
}

async function childRows(where, params) {
  const [rows] = await pool.execute(
    `SELECT ch.FirstName, ch.LastName, DATE_FORMAT(ch.DateOfBirth, '%Y-%m-%d') AS DateOfBirth,
            ch.IsArchived,
            cc.CaretakerFirstName, cc.CaretakerLastName, cc.IsPrimaryCaretaker,
            c.Username AS CaretakerUsername, c.Email, c.Phone, c.MailingAddress
     FROM CHILD ch
     LEFT JOIN CHILD_CARETAKER cc
       ON cc.ChildFirstName = ch.FirstName AND cc.ChildLastName = ch.LastName
       AND cc.IsArchived = FALSE
     LEFT JOIN CARETAKER_PROFILE c
       ON c.FirstName = cc.CaretakerFirstName AND c.LastName = cc.CaretakerLastName
       AND c.IsArchived = FALSE
     WHERE ${where}
     ORDER BY ch.FirstName, ch.LastName, cc.IsPrimaryCaretaker DESC, cc.CaretakerFirstName`,
    params);
  return rows;
}

export async function searchChildren(username, firstName, lastName) {
  const filters = ['ch.IsArchived = FALSE', `EXISTS (
    SELECT 1
    FROM CARETAKER_PROFILE actor
    JOIN CHILD_CARETAKER primary_link
      ON primary_link.CaretakerFirstName = actor.FirstName
      AND primary_link.CaretakerLastName = actor.LastName
    WHERE actor.Username = ? AND actor.IsArchived = FALSE
      AND primary_link.ChildFirstName = ch.FirstName
      AND primary_link.ChildLastName = ch.LastName
      AND primary_link.IsPrimaryCaretaker = TRUE AND primary_link.IsArchived = FALSE
  )`];
  const params = [username];
  if (firstName) {
    filters.push('ch.FirstName LIKE ?');
    params.push(`%${firstName}%`);
  }
  if (lastName) {
    filters.push('ch.LastName LIKE ?');
    params.push(`%${lastName}%`);
  }
  return childRows(filters.join(' AND '), params);
}

export async function getChildByName(firstName, lastName) {
  const rows = await childRows('ch.FirstName = ? AND ch.LastName = ? AND ch.IsArchived = FALSE', [firstName, lastName]);
  return rows;
}

export async function hasPrimaryCaretakerAccess(username, firstName, lastName) {
  const [[access]] = await pool.execute(
    `SELECT 1 AS HasAccess
     FROM CHILD ch
     JOIN CHILD_CARETAKER cc
       ON cc.ChildFirstName = ch.FirstName AND cc.ChildLastName = ch.LastName
       AND cc.IsPrimaryCaretaker = TRUE AND cc.IsArchived = FALSE
     JOIN CARETAKER_PROFILE c
       ON c.FirstName = cc.CaretakerFirstName AND c.LastName = cc.CaretakerLastName
       AND c.Username = ? AND c.IsArchived = FALSE
     JOIN USER_ACCOUNT a ON a.Username = c.Username AND a.Role = 'Caretaker' AND a.IsArchived = FALSE
     WHERE ch.FirstName = ? AND ch.LastName = ? AND ch.IsArchived = FALSE`,
    [username, firstName, lastName]);
  return !!access;
}

export async function createChildEnrollmentRequest(request) {
  return inTransaction(async (connection) => {
    const [[existingChild]] = await connection.execute(
      'SELECT IsArchived FROM CHILD WHERE FirstName = ? AND LastName = ? FOR UPDATE',
      [request.firstName, request.lastName]);
    if (existingChild && !existingChild.IsArchived) {
      throw httpError(409, 'A child with this name is already enrolled');
    }

    const [[existingRequest]] = await connection.execute(
      `SELECT CreatedOn FROM CHILD_ENROLLMENT_REQUEST
       WHERE ChildFirstName = ? AND ChildLastName = ? AND RequestType = 'New' AND Status = 'Pending'
       LIMIT 1 FOR UPDATE`,
      [request.firstName, request.lastName]);
    if (existingRequest) throw httpError(409, 'An enrollment request for this child is already pending');

    await connection.execute(
      `INSERT INTO CHILD_ENROLLMENT_REQUEST
         (ChildFirstName, ChildLastName, DateOfBirth, PrimaryFirstName, PrimaryLastName, RequestType)
       VALUES (?, ?, ?, ?, ?, 'New')`,
      [request.firstName, request.lastName, request.dateOfBirth, request.primaryCaretaker.firstName, request.primaryCaretaker.lastName]);

    const [[created]] = await connection.execute(
      `SELECT DATE_FORMAT(CreatedOn, '%Y-%m-%d %H:%i:%s') AS CreatedOn
       FROM CHILD_ENROLLMENT_REQUEST
       WHERE ChildFirstName = ? AND ChildLastName = ? AND RequestType = 'New' AND Status = 'Pending'
       ORDER BY CreatedOn DESC LIMIT 1`,
      [request.firstName, request.lastName]);
    return { createdOn: created.CreatedOn };
  });
}

export async function requestChildRemoval(request) {
  return inTransaction(async (connection) => {
    const [[child]] = await connection.execute(
      `SELECT ch.DateOfBirth, actor.FirstName AS PrimaryFirstName, actor.LastName AS PrimaryLastName
       FROM CHILD ch
       JOIN CARETAKER_PROFILE actor ON actor.Username = ?
       JOIN CHILD_CARETAKER primary_link
         ON primary_link.ChildFirstName = ch.FirstName AND primary_link.ChildLastName = ch.LastName
         AND primary_link.CaretakerFirstName = actor.FirstName
         AND primary_link.CaretakerLastName = actor.LastName
         AND primary_link.IsPrimaryCaretaker = TRUE AND primary_link.IsArchived = FALSE
       WHERE ch.FirstName = ? AND ch.LastName = ? AND ch.IsArchived = FALSE
         AND actor.IsArchived = FALSE
       FOR UPDATE`,
      [request.actorUsername, request.firstName, request.lastName]);
    if (!child) {
      const [[exists]] = await connection.execute(
        'SELECT 1 AS Found FROM CHILD WHERE FirstName = ? AND LastName = ? AND IsArchived = FALSE',
        [request.firstName, request.lastName]);
      throw httpError(exists ? 403 : 404, exists
        ? 'Only the primary caretaker can request child removal'
        : 'Active child was not found');
    }

    const [[existingRequest]] = await connection.execute(
      `SELECT CreatedOn FROM CHILD_ENROLLMENT_REQUEST
       WHERE ChildFirstName = ? AND ChildLastName = ? AND RequestType = 'Remove' AND Status = 'Pending'
       LIMIT 1 FOR UPDATE`,
      [request.firstName, request.lastName]);
    if (existingRequest) throw httpError(409, 'A removal request for this child is already pending');

    await connection.execute(
      `INSERT INTO CHILD_ENROLLMENT_REQUEST
         (ChildFirstName, ChildLastName, DateOfBirth, PrimaryFirstName, PrimaryLastName, RequestType)
       VALUES (?, ?, ?, ?, ?, 'Remove')`,
      [request.firstName, request.lastName, child.DateOfBirth, child.PrimaryFirstName, child.PrimaryLastName]);
    const [[created]] = await connection.execute(
      `SELECT DATE_FORMAT(CreatedOn, '%Y-%m-%d %H:%i:%s') AS CreatedOn
       FROM CHILD_ENROLLMENT_REQUEST
       WHERE ChildFirstName = ? AND ChildLastName = ? AND RequestType = 'Remove' AND Status = 'Pending'
       ORDER BY CreatedOn DESC LIMIT 1`,
      [request.firstName, request.lastName]);
    return { createdOn: created.CreatedOn };
  });
}

export async function getChildRequestsQueue() {
  const [rows] = await pool.execute(
    `SELECT r.ChildFirstName, r.ChildLastName,
            DATE_FORMAT(r.DateOfBirth, '%Y-%m-%d') AS DateOfBirth,
            r.PrimaryFirstName, r.PrimaryLastName, r.RequestType,
            r.Status, DATE_FORMAT(r.CreatedOn, '%Y-%m-%d %H:%i:%s') AS CreatedOn,
            c.Email, c.Phone, c.MailingAddress
     FROM CHILD_ENROLLMENT_REQUEST r
     JOIN CARETAKER_PROFILE c
       ON c.FirstName = r.PrimaryFirstName AND c.LastName = r.PrimaryLastName
     WHERE r.Status = 'Pending'
     ORDER BY r.CreatedOn, r.ChildFirstName, r.ChildLastName`);
  return rows;
}

export async function processChildEnrollment(request, status) {
  return inTransaction(async (connection) => {
    const [[storedRequest]] = await connection.execute(
      `SELECT ChildFirstName, ChildLastName, DateOfBirth, PrimaryFirstName, PrimaryLastName, RequestType, Status
       FROM CHILD_ENROLLMENT_REQUEST
       WHERE ChildFirstName = ? AND ChildLastName = ? AND CreatedOn = ? FOR UPDATE`,
      [request.firstName, request.lastName, request.createdOn]);
    if (!storedRequest) throw httpError(404, 'Child request was not found');
    if (storedRequest.Status !== 'Pending') throw httpError(409, 'Child request has already been reviewed');

    if (status === 'Approved' && storedRequest.RequestType === 'New') {
      const [[existingChild]] = await connection.execute(
        'SELECT FirstName FROM CHILD WHERE FirstName = ? AND LastName = ? FOR UPDATE',
        [storedRequest.ChildFirstName, storedRequest.ChildLastName]);
      if (existingChild) {
        await connection.execute(
          `UPDATE CHILD SET DateOfBirth = ?, IsArchived = FALSE, EnrolledOn = NOW(), WithdrawnOn = NULL
           WHERE FirstName = ? AND LastName = ?`,
          [storedRequest.DateOfBirth, storedRequest.ChildFirstName, storedRequest.ChildLastName]);
      } else {
        await connection.execute(
          `INSERT INTO CHILD (FirstName, LastName, DateOfBirth, IsArchived, EnrolledOn)
           VALUES (?, ?, ?, FALSE, NOW())`,
          [storedRequest.ChildFirstName, storedRequest.ChildLastName, storedRequest.DateOfBirth]);
      }

      await connection.execute(
        `INSERT INTO CHILD_CARETAKER
           (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName, IsPrimaryCaretaker, IsArchived, ArchivedOn)
         VALUES (?, ?, ?, ?, TRUE, FALSE, NULL)
         ON DUPLICATE KEY UPDATE IsPrimaryCaretaker = TRUE, IsArchived = FALSE, ArchivedOn = NULL`,
        [storedRequest.ChildFirstName, storedRequest.ChildLastName,
          storedRequest.PrimaryFirstName, storedRequest.PrimaryLastName]);
    } else if (status === 'Approved' && storedRequest.RequestType === 'Remove') {
      const [archiveResult] = await connection.execute(
        `UPDATE CHILD SET IsArchived = TRUE, WithdrawnOn = NOW()
         WHERE FirstName = ? AND LastName = ? AND IsArchived = FALSE`,
        [storedRequest.ChildFirstName, storedRequest.ChildLastName]);
      if (!archiveResult.affectedRows) throw httpError(404, 'Active child was not found');
      await connection.execute(
        `UPDATE CHILD_CARETAKER SET IsArchived = TRUE, ArchivedOn = NOW()
         WHERE ChildFirstName = ? AND ChildLastName = ? AND IsArchived = FALSE`,
        [storedRequest.ChildFirstName, storedRequest.ChildLastName]);
    }

    await connection.execute(
      `UPDATE CHILD_ENROLLMENT_REQUEST SET Status = ?, ReviewedOn = NOW()
       WHERE ChildFirstName = ? AND ChildLastName = ? AND CreatedOn = ?`,
      [status, storedRequest.ChildFirstName, storedRequest.ChildLastName, request.createdOn]);
    return { status };
  });
}
