import { pool } from '../db.js';
import { lockMatchingCaretaker } from './DBInterfaceProfiles.js';

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export async function inTransaction(action) {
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

export async function getActiveCaretakerProfile(username) {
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
            EXISTS (SELECT 1 FROM CHILD_ENROLLMENT_REQUEST pending
                    WHERE pending.ChildFirstName = ch.FirstName AND pending.ChildLastName = ch.LastName
                      AND pending.RequestType = 'Remove' AND pending.Status = 'Pending') AS HasPendingRemoval,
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

export async function getAllChildren(caretakerFirstName, caretakerLastName, firstName, lastName) {
  const filters = ['ch.IsArchived = FALSE', `EXISTS (
    SELECT 1
    FROM CARETAKER_PROFILE actor
    JOIN CHILD_CARETAKER primary_link
      ON primary_link.CaretakerFirstName = actor.FirstName
      AND primary_link.CaretakerLastName = actor.LastName
    WHERE actor.FirstName = ? AND actor.LastName = ? AND actor.IsArchived = FALSE
      AND primary_link.ChildFirstName = ch.FirstName
      AND primary_link.ChildLastName = ch.LastName
      AND primary_link.IsPrimaryCaretaker = TRUE AND primary_link.IsArchived = FALSE
  )`];
  const params = [caretakerFirstName, caretakerLastName];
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

export async function getChild(firstName, lastName) {
  const rows = await childRows('ch.FirstName = ? AND ch.LastName = ? AND ch.IsArchived = FALSE', [firstName, lastName]);
  return rows;
}

export function getStaffChildren() {
  return childRows(`ch.IsArchived = FALSE OR EXISTS (
    SELECT 1 FROM ATTENDANCE a
    WHERE a.ChildFirstName = ch.FirstName AND a.ChildLastName = ch.LastName
      AND a.DroppedOffAt < CURRENT_DATE + INTERVAL 1 DAY
      AND (a.PickedUpAt IS NULL OR a.PickedUpAt >= CURRENT_DATE)
  )`, []);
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

async function lockPrimaryCaretakerChild(connection, username, firstName, lastName) {
  const [[child]] = await connection.execute(
    `SELECT ch.FirstName
     FROM CHILD ch
     JOIN CHILD_CARETAKER cc
       ON cc.ChildFirstName = ch.FirstName AND cc.ChildLastName = ch.LastName
       AND cc.IsPrimaryCaretaker = TRUE AND cc.IsArchived = FALSE
     JOIN CARETAKER_PROFILE actor
       ON actor.FirstName = cc.CaretakerFirstName AND actor.LastName = cc.CaretakerLastName
       AND actor.Username = ? AND actor.IsArchived = FALSE
     JOIN USER_ACCOUNT account
       ON account.Username = actor.Username AND account.Role = 'Caretaker' AND account.IsArchived = FALSE
     WHERE ch.FirstName = ? AND ch.LastName = ? AND ch.IsArchived = FALSE
     FOR UPDATE`,
    [username, firstName, lastName]);
  if (child) return;

  const [[exists]] = await connection.execute(
    'SELECT 1 AS Found FROM CHILD WHERE FirstName = ? AND LastName = ? AND IsArchived = FALSE',
    [firstName, lastName]);
  throw httpError(exists ? 403 : 404, exists
    ? 'Only the primary caretaker can manage secondary caretakers'
    : 'Active child was not found');
}

async function linkSecondaryCaretaker(connection, username, firstName, lastName, caretakerProfile) {
  const caretaker = await lockMatchingCaretaker(connection, caretakerProfile);

  if (!caretaker) {
    await connection.execute(
      `INSERT INTO CARETAKER_PROFILE
         (FirstName, LastName, Username, Phone, MailingAddress, Email, IsArchived)
       VALUES (?, ?, NULL, ?, ?, ?, FALSE)`,
      [caretakerProfile.firstName, caretakerProfile.lastName, caretakerProfile.phone,
        caretakerProfile.mailingAddress, caretakerProfile.email]);
  } else if (username === caretaker.Username) {
    throw httpError(409, 'The primary caretaker is already authorized');
  }

  const caretakerKey = [caretaker?.FirstName ?? caretakerProfile.firstName, caretaker?.LastName ?? caretakerProfile.lastName];
  const [[existing]] = await connection.execute(
    `SELECT IsArchived FROM CHILD_CARETAKER
     WHERE ChildFirstName = ? AND ChildLastName = ?
       AND CaretakerFirstName = ? AND CaretakerLastName = ?
     FOR UPDATE`,
    [firstName, lastName, ...caretakerKey]);
  if (existing && !existing.IsArchived) throw httpError(409, 'This caretaker is already authorized');

  await connection.execute(
    `INSERT INTO CHILD_CARETAKER
       (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName, IsPrimaryCaretaker, IsArchived, ArchivedOn)
     VALUES (?, ?, ?, ?, FALSE, FALSE, NULL)
     ON DUPLICATE KEY UPDATE IsPrimaryCaretaker = FALSE, IsArchived = FALSE, ArchivedOn = NULL`,
    [firstName, lastName, ...caretakerKey]);
  return {
    ...(caretaker?.Username ? { username: caretaker.Username } : {}),
    firstName: caretakerKey[0],
    lastName: caretakerKey[1],
  };
}

export async function addChildCaretakerMapping(username, firstName, lastName, caretakerProfile) {
  return inTransaction(async (connection) => {
    await lockPrimaryCaretakerChild(connection, username, firstName, lastName);
    return linkSecondaryCaretaker(connection, username, firstName, lastName, caretakerProfile);
  });
}

export async function removeChildCaretakerMapping(username, firstName, lastName, caretakerFirstName, caretakerLastName) {
  return inTransaction(async (connection) => {
    await lockPrimaryCaretakerChild(connection, username, firstName, lastName);
    const [[link]] = await connection.execute(
      `SELECT cc.CaretakerFirstName, cc.CaretakerLastName
       FROM CHILD_CARETAKER cc
       WHERE cc.ChildFirstName = ? AND cc.ChildLastName = ?
         AND cc.CaretakerFirstName = ? AND cc.CaretakerLastName = ?
         AND cc.IsPrimaryCaretaker = FALSE AND cc.IsArchived = FALSE
       FOR UPDATE`,
      [firstName, lastName, caretakerFirstName, caretakerLastName]);
    if (!link) throw httpError(404, 'Authorized secondary caretaker was not found');

    await connection.execute(
      `UPDATE CHILD_CARETAKER SET IsArchived = TRUE, ArchivedOn = NOW()
       WHERE ChildFirstName = ? AND ChildLastName = ?
         AND CaretakerFirstName = ? AND CaretakerLastName = ?
         AND IsPrimaryCaretaker = FALSE AND IsArchived = FALSE`,
      [firstName, lastName, link.CaretakerFirstName, link.CaretakerLastName]);
  });
}

async function lockEnrollmentIdentity(connection, firstName, lastName, dateOfBirth, primaryFirst, primaryLast) {
  const [[child]] = await connection.execute(
    `SELECT IsArchived, DateOfBirth = ? AS MatchesBirthDate FROM CHILD
     WHERE FirstName = ? AND LastName = ? FOR UPDATE`, [dateOfBirth, firstName, lastName]);
  if (!child) return false;
  if (!child.IsArchived) throw httpError(409, 'A child with this name is already enrolled.');
  const collision = 'An existing record has this name. Staff must confirm the child and primary caretaker before enrollment.';
  if (!child.MatchesBirthDate) throw httpError(409, collision);

  // Legacy pending records and withdrawn children retain their archived primary link.
  const [priorFamilies] = await connection.execute(
    `SELECT CaretakerFirstName = ? AND CaretakerLastName = ? AS MatchesPrimary
     FROM CHILD_CARETAKER WHERE ChildFirstName = ? AND ChildLastName = ?
       AND IsPrimaryCaretaker = TRUE LIMIT 2 FOR UPDATE`, [primaryFirst, primaryLast, firstName, lastName]);
  if (priorFamilies.length !== 1 || !priorFamilies[0].MatchesPrimary) throw httpError(409, collision);
  return true;
}

export async function addChildEnrollmentRequest(request) {
  return inTransaction(async (connection) => {
    await lockEnrollmentIdentity(connection, request.firstName, request.lastName, request.dateOfBirth,
      request.primaryCaretaker.firstName, request.primaryCaretaker.lastName);

    const [[existingRequest]] = await connection.execute(
      `SELECT CreatedOn FROM CHILD_ENROLLMENT_REQUEST
       WHERE ChildFirstName = ? AND ChildLastName = ? AND RequestType = 'New' AND Status = 'Pending'
       LIMIT 1 FOR UPDATE`,
      [request.firstName, request.lastName]);
    if (existingRequest) throw httpError(409, 'An enrollment request for this child is already pending');

    await connection.execute(
      `INSERT INTO CHILD_ENROLLMENT_REQUEST
         (ChildFirstName, ChildLastName, DateOfBirth, PrimaryFirstName, PrimaryLastName, RequestType, AdditionalCaretakers)
       VALUES (?, ?, ?, ?, ?, 'New', ?)`,
      [request.firstName, request.lastName, request.dateOfBirth, request.primaryCaretaker.firstName, request.primaryCaretaker.lastName,
        JSON.stringify(request.additionalCaretakers || [])]);

    const [[created]] = await connection.execute(
      `SELECT DATE_FORMAT(CreatedOn, '%Y-%m-%d %H:%i:%s') AS CreatedOn
       FROM CHILD_ENROLLMENT_REQUEST
       WHERE ChildFirstName = ? AND ChildLastName = ? AND RequestType = 'New' AND Status = 'Pending'
       ORDER BY CreatedOn DESC LIMIT 1`,
      [request.firstName, request.lastName]);
    return { createdOn: created.CreatedOn };
  });
}

export async function addChildRemovalRequest(request) {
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
            c.Email, c.Phone, c.MailingAddress, r.AdditionalCaretakers,
            secondary.FirstName AS SecondaryFirstName, secondary.LastName AS SecondaryLastName,
            secondary.Email AS SecondaryEmail, secondary.Phone AS SecondaryPhone,
            secondary.MailingAddress AS SecondaryAddress
     FROM CHILD_ENROLLMENT_REQUEST r
     JOIN CARETAKER_PROFILE c
       ON c.FirstName = r.PrimaryFirstName AND c.LastName = r.PrimaryLastName
     LEFT JOIN CHILD_CARETAKER cc
       ON r.RequestType = 'Remove' AND cc.ChildFirstName = r.ChildFirstName AND cc.ChildLastName = r.ChildLastName
         AND cc.IsPrimaryCaretaker = FALSE AND cc.IsArchived = FALSE
     LEFT JOIN CARETAKER_PROFILE secondary
       ON secondary.FirstName = cc.CaretakerFirstName AND secondary.LastName = cc.CaretakerLastName
         AND secondary.IsArchived = FALSE
     WHERE r.Status = 'Pending'
     ORDER BY r.CreatedOn, r.ChildFirstName, r.ChildLastName, secondary.FirstName, secondary.LastName`);
  return rows;
}

export async function processChildEnrollmentRequest(request, status) {
  return inTransaction(async (connection) => {
    const [[storedRequest]] = await connection.execute(
      `SELECT ChildFirstName, ChildLastName, DATE_FORMAT(DateOfBirth, '%Y-%m-%d') AS DateOfBirth,
              PrimaryFirstName, PrimaryLastName, RequestType, Status, AdditionalCaretakers
       FROM CHILD_ENROLLMENT_REQUEST
       WHERE ChildFirstName = ? AND ChildLastName = ? AND CreatedOn = ? FOR UPDATE`,
      [request.firstName, request.lastName, request.createdOn]);
    if (!storedRequest) throw httpError(404, 'Child request was not found');
    if (storedRequest.Status !== 'Pending') throw httpError(409, 'Child request has already been reviewed');

    if (status === 'Approved' && storedRequest.RequestType === 'New') {
      const [[primary]] = await connection.execute(
        `SELECT cp.Username, TIMESTAMPDIFF(YEAR, ?, CURRENT_DATE) AS ChildAge
         FROM CARETAKER_PROFILE cp JOIN USER_ACCOUNT a ON a.Username = cp.Username
         WHERE cp.FirstName = ? AND cp.LastName = ? AND cp.IsArchived = FALSE
           AND a.IsArchived = FALSE AND a.Role = 'Caretaker' FOR UPDATE`,
        [storedRequest.DateOfBirth, storedRequest.PrimaryFirstName, storedRequest.PrimaryLastName]);
      if (!primary) throw httpError(409, 'The primary caretaker is no longer active.');
      if (primary.ChildAge < 2 || primary.ChildAge >= 6) {
        throw httpError(409, 'This child must be two through five years old when staff approve admission.');
      }
      const returningChild = await lockEnrollmentIdentity(connection, storedRequest.ChildFirstName, storedRequest.ChildLastName,
        storedRequest.DateOfBirth, storedRequest.PrimaryFirstName, storedRequest.PrimaryLastName);
      if (returningChild) {
        await connection.execute(
          `UPDATE CHILD SET IsArchived = FALSE, EnrolledOn = NOW(), WithdrawnOn = NULL
           WHERE FirstName = ? AND LastName = ? AND IsArchived = TRUE`,
          [storedRequest.ChildFirstName, storedRequest.ChildLastName]);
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
      for (const person of storedRequest.AdditionalCaretakers || []) {
        await linkSecondaryCaretaker(connection, primary.Username, storedRequest.ChildFirstName,
          storedRequest.ChildLastName, person);
      }
    } else if (status === 'Approved' && storedRequest.RequestType === 'Remove') {
      const childKey = [storedRequest.ChildFirstName, storedRequest.ChildLastName];
      await connection.execute('SELECT FirstName FROM CHILD WHERE FirstName = ? AND LastName = ? FOR UPDATE', childKey);
      const [[openVisit]] = await connection.execute(
        'SELECT DroppedOffAt FROM ATTENDANCE WHERE ChildFirstName = ? AND ChildLastName = ? AND PickedUpAt IS NULL LIMIT 1 FOR UPDATE',
        childKey);
      if (openVisit) throw httpError(409, 'Record pickup before approving withdrawal for this child.');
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
