import { pool } from '../db.js';
import { lockMatchingCaretaker } from './DBInterfaceProfiles.js';

export async function createAccountRequest(request) {
  await pool.execute(
    `INSERT INTO USER_ACCOUNT_REQUEST
       (FirstName, LastName, Phone, MailingAddress, Email, RequestType, RequestedRole)
     VALUES (?, ?, ?, ?, ?, 'New', ?)`,
    [request.firstName, request.lastName, request.phone, request.mailingAddress, request.email, request.requestedRole]);
}

export async function getAccountRequestsQueue(type = 'New') {
  const combined = type === 'All';
  const [rows] = await pool.execute(
    `SELECT FirstName, LastName, Phone, MailingAddress, Email, RequestType, RequestedRole, Username,
            CreatedOn, DATE_FORMAT(CreatedOn, '%Y-%m-%d %H:%i:%s') AS RequestTimestamp, Status
     FROM USER_ACCOUNT_REQUEST
     WHERE Status = 'Pending' AND RequestType ${combined ? "IN ('New', 'Remove')" : '= ?'}
     ORDER BY CreatedOn ASC, FirstName ASC, LastName ASC`, combined ? [] : [type]);
  return rows;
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

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function lockPendingAccountRequest(connection, firstName, lastName, createdOn, type = 'New') {
  const params = [firstName, lastName, type];
  if (createdOn !== undefined) params.push(createdOn);
  const [requests] = await connection.execute(
    `SELECT FirstName, LastName, Phone, MailingAddress, Email, RequestedRole, Username,
            DATE_FORMAT(CreatedOn, '%Y-%m-%d %H:%i:%s') AS CreatedOn
     FROM USER_ACCOUNT_REQUEST
     WHERE FirstName = ? AND LastName = ? AND RequestType = ? AND Status = 'Pending'
       ${createdOn === undefined ? '' : 'AND CreatedOn = ?'}
     ORDER BY CreatedOn ASC LIMIT 2 FOR UPDATE`,
    params);
  if (!requests.length) throw httpError(404, 'This pending account request was not found');
  if (requests.length > 1) throw httpError(409, 'More than one pending request matches that name. Select a submission time.');
  return requests[0];
}

export async function approveUserAccountRequest(firstName, lastName, createdOn, passwordHash, sendCredentials) {
  return inTransaction(async (connection) => {
    const request = await lockPendingAccountRequest(connection, firstName, lastName, createdOn);
    const caretaker = request.RequestedRole === 'Caretaker' ? await lockMatchingCaretaker(connection, {
      firstName: request.FirstName, lastName: request.LastName,
      phone: request.Phone, email: request.Email, mailingAddress: request.MailingAddress,
    }) : null;
    if (caretaker?.Username) throw httpError(409, 'This caretaker already has an account');
    const email = caretaker?.Email ?? request.Email;
    const cleanFirstName = request.FirstName.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z]/gi, '').toLowerCase();
    const cleanLastName = request.LastName.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z]/gi, '').toLowerCase();
    if (!cleanFirstName || !cleanLastName) throw httpError(400, 'A username cannot be generated from this name');

    const startingSuffix = Math.floor(Math.random() * 100);
    let username;
    for (let offset = 0; offset < 100; offset += 1) {
      const suffix = String((startingSuffix + offset) % 100).padStart(2, '0');
      const candidate = `${cleanFirstName[0]}${cleanLastName.slice(0, 61)}${suffix}`;
      const [matches] = await connection.execute(
        'SELECT Username FROM USER_ACCOUNT WHERE Username = ?', [candidate]);
      if (!matches.length) {
        username = candidate;
        break;
      }
    }
    if (!username) throw httpError(409, 'All usernames for this name are already in use');

    await connection.execute(
      `INSERT INTO USER_ACCOUNT (Username, Email, Role, IsArchived)
       VALUES (?, ?, ?, FALSE)`,
      [username, email, request.RequestedRole]);
    await connection.execute(
      'INSERT INTO USER_LOGIN (Username, PasswordHash, MustChangePassword) VALUES (?, ?, TRUE)',
      [username, passwordHash]);

    if (caretaker) {
      await connection.execute(
        `UPDATE CARETAKER_PROFILE SET Username = ?
         WHERE FirstName = ? AND LastName = ? AND Username IS NULL`,
        [username, caretaker.FirstName, caretaker.LastName]);
    } else if (request.RequestedRole === 'Caretaker') {
      await connection.execute(
        `INSERT INTO CARETAKER_PROFILE
           (FirstName, LastName, Username, Phone, MailingAddress, Email, IsArchived)
         VALUES (?, ?, ?, ?, ?, ?, FALSE)`,
        [request.FirstName, request.LastName, username, request.Phone, request.MailingAddress, request.Email]);
    } else {
      await connection.execute(
        `INSERT INTO STAFF_PROFILE (FirstName, LastName, Username, Phone)
         VALUES (?, ?, ?, ?)`,
        [request.FirstName, request.LastName, username, request.Phone]);
    }

    await connection.execute(
      `UPDATE USER_ACCOUNT_REQUEST
       SET Status = 'Approved', ReviewedOn = NOW(), Username = ?
       WHERE FirstName = ? AND LastName = ? AND RequestType = 'New' AND CreatedOn = ?`,
      [username, request.FirstName, request.LastName, request.CreatedOn]);

    // A delivery failure rolls back the approval so the administrator can retry it.
    await sendCredentials?.(email, username);
    return {
      username,
      firstName: request.FirstName,
      lastName: request.LastName,
      email,
      role: request.RequestedRole,
    };
  });
}

export async function rejectUserAccountRequest(firstName, lastName, createdOn, type) {
  return inTransaction(async (connection) => {
    const request = await lockPendingAccountRequest(connection, firstName, lastName, createdOn, type);
    await connection.execute(
      `UPDATE USER_ACCOUNT_REQUEST SET Status = 'Rejected', ReviewedOn = NOW()
       WHERE FirstName = ? AND LastName = ? AND RequestType = ? AND CreatedOn = ?`,
      [request.FirstName, request.LastName, type, request.CreatedOn]);
  });
}

export async function requestAccountRemoval(username) {
  return inTransaction(async (connection) => {
    const [[account]] = await connection.execute(
      `SELECT a.Username, a.Role, a.Email, a.IsArchived,
              COALESCE(c.FirstName, s.FirstName) AS FirstName, COALESCE(c.LastName, s.LastName) AS LastName,
              COALESCE(c.Phone, s.Phone) AS Phone, c.MailingAddress
       FROM USER_ACCOUNT a
       LEFT JOIN CARETAKER_PROFILE c ON c.Username = a.Username
       LEFT JOIN STAFF_PROFILE s ON s.Username = a.Username
       WHERE a.Username = ? FOR UPDATE`, [username]);
    if (!account || account.IsArchived) throw httpError(404, 'Active user account was not found');
    if (account.Role === 'Administrator') throw httpError(403, 'Administrator accounts cannot be archived');
    const [[pending]] = await connection.execute(
      `SELECT CreatedOn FROM USER_ACCOUNT_REQUEST WHERE Username = ? AND RequestType = 'Remove'
       AND Status = 'Pending' LIMIT 1 FOR UPDATE`, [username]);
    if (pending) return;
    await connection.execute(
      `INSERT INTO USER_ACCOUNT_REQUEST (FirstName, LastName, Phone, MailingAddress, Email, RequestType, RequestedRole, Username)
       VALUES (?, ?, ?, ?, ?, 'Remove', ?, ?)`,
      [account.FirstName, account.LastName, account.Phone, account.MailingAddress, account.Email, account.Role, account.Username]);
  });
}

async function archiveReviewedAccount(connection, username) {
  const [[account]] = await connection.execute(
    'SELECT Role, IsArchived FROM USER_ACCOUNT WHERE Username = ? FOR UPDATE', [username]);
  if (!account) throw httpError(404, 'User account was not found');
  if (account.Role === 'Administrator') throw httpError(403, 'Administrator accounts cannot be archived');
  if (account.IsArchived) return;

  if (account.Role === 'Caretaker') {
    const [[primaryCaretaker]] = await connection.execute(
      `SELECT COUNT(*) AS Count
       FROM CARETAKER_PROFILE cp
       JOIN CHILD_CARETAKER cc
         ON cc.CaretakerFirstName = cp.FirstName AND cc.CaretakerLastName = cp.LastName
       JOIN CHILD ch ON ch.FirstName = cc.ChildFirstName AND ch.LastName = cc.ChildLastName
       WHERE cp.Username = ? AND cc.IsPrimaryCaretaker = TRUE AND cc.IsArchived = FALSE AND ch.IsArchived = FALSE`,
      [username]);
    if (primaryCaretaker.Count > 0) {
      throw httpError(409, 'Cannot archive a primary caretaker while they are linked to active children');
    }
    await connection.execute(
      'UPDATE CARETAKER_PROFILE SET IsArchived = TRUE, ArchivedOn = NOW() WHERE Username = ?', [username]);
  }

  await connection.execute(
    'UPDATE USER_ACCOUNT SET IsArchived = TRUE, ArchivedOn = NOW() WHERE Username = ?', [username]);
  await connection.execute('DELETE FROM USER_SESSION WHERE Username = ?', [username]);
}

async function completeRemoval(connection, request) {
  await archiveReviewedAccount(connection, request.Username);
  await connection.execute(
    `UPDATE USER_ACCOUNT_REQUEST SET Status = 'Approved', ReviewedOn = NOW()
     WHERE FirstName = ? AND LastName = ? AND CreatedOn = ? AND RequestType = 'Remove' AND Status = 'Pending'`,
    [request.FirstName, request.LastName, request.CreatedOn]);
  return { username: request.Username };
}

export function approveRemovalRequest(firstName, lastName, createdOn) {
  return inTransaction(async (connection) => {
    const request = await lockPendingAccountRequest(connection, firstName, lastName, createdOn, 'Remove');
    return completeRemoval(connection, request);
  });
}

export function archiveUserAccount(username) {
  return inTransaction(async (connection) => {
    const [requests] = await connection.execute(
      `SELECT FirstName, LastName, Username, DATE_FORMAT(CreatedOn, '%Y-%m-%d %H:%i:%s') AS CreatedOn
       FROM USER_ACCOUNT_REQUEST WHERE Username = ? AND RequestType = 'Remove' AND Status = 'Pending'
       ORDER BY CreatedOn LIMIT 2 FOR UPDATE`, [username]);
    if (requests.length !== 1) throw httpError(409, 'Select a pending removal request to archive this account');
    return completeRemoval(connection, requests[0]);
  });
}

export async function updateUserProfile(username, phone, mailingAddress, email) {
  return inTransaction(async (connection) => {
    const [[account]] = await connection.execute(
      'SELECT Role, IsArchived, Email FROM USER_ACCOUNT WHERE Username = ? FOR UPDATE', [username]);
    if (!account || account.IsArchived) throw httpError(404, 'Active user account was not found');

    const emailChanged = email !== undefined && email !== account.Email;
    if (emailChanged) {
      await connection.execute('UPDATE USER_ACCOUNT SET Email = ? WHERE Username = ?', [email, username]);
    }

    if (account.Role === 'Administrator') {
      if (phone !== undefined || mailingAddress !== undefined) throw httpError(400, 'Administrators have only an email address');
      return emailChanged;
    }
    if (account.Role === 'Caretaker') {
      await connection.execute(
        `UPDATE CARETAKER_PROFILE SET Phone = COALESCE(?, Phone), MailingAddress = COALESCE(?, MailingAddress),
         Email = COALESCE(?, Email) WHERE Username = ?`, [phone ?? null, mailingAddress ?? null, email ?? null, username]);
    } else {
      if (mailingAddress !== undefined) throw httpError(400, 'Mailing addresses are only stored for caretaker profiles');
      if (phone !== undefined) await connection.execute('UPDATE STAFF_PROFILE SET Phone = ? WHERE Username = ?', [phone, username]);
    }
    return emailChanged;
  });
}

async function queryUserAccounts(filters = [], params = []) {
  const [rows] = await pool.execute(
    `SELECT * FROM (
       SELECT a.Username, a.Role, a.Email, a.IsArchived, c.FirstName, c.LastName,
              c.Phone, c.MailingAddress,
              EXISTS (
                SELECT 1
                FROM CHILD_CARETAKER cc
                JOIN CHILD ch ON ch.FirstName = cc.ChildFirstName AND ch.LastName = cc.ChildLastName
                WHERE cc.CaretakerFirstName = c.FirstName AND cc.CaretakerLastName = c.LastName
                  AND cc.IsPrimaryCaretaker = TRUE AND cc.IsArchived = FALSE AND ch.IsArchived = FALSE
              ) AS IsPrimaryCaretaker
       FROM USER_ACCOUNT a
       JOIN CARETAKER_PROFILE c ON c.Username = a.Username
       UNION ALL
       SELECT a.Username, a.Role, a.Email, a.IsArchived, s.FirstName, s.LastName,
              s.Phone, NULL AS MailingAddress, FALSE AS IsPrimaryCaretaker
       FROM USER_ACCOUNT a
       JOIN STAFF_PROFILE s ON s.Username = a.Username
       UNION ALL
       SELECT a.Username, a.Role, a.Email, a.IsArchived, '' AS FirstName, '' AS LastName,
              NULL AS Phone, NULL AS MailingAddress, FALSE AS IsPrimaryCaretaker
       FROM USER_ACCOUNT a WHERE a.Role = 'Administrator'
     ) AS users
     ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''}
     ORDER BY FirstName, LastName, Username`,
    params);
  return rows;
}

export async function getAllUserAccounts() {
  return queryUserAccounts();
}

export async function searchUser(firstName, lastName, phone, query = '') {
  if (query) {
    const fullName = query.replace(/\s+/g, ' ');
    const phoneDigits = query.replace(/[\s().+-]/g, '');
    const phoneQuery = /^\d+$/.test(phoneDigits) ? phoneDigits : null;
    return queryUserAccounts([
      `(LOCATE(?, Username) > 0 OR LOCATE(?, CONCAT_WS(' ', FirstName, LastName)) > 0
        OR LOCATE(?, Email) > 0 OR LOCATE(?, Phone) > 0)`,
    ], [query, fullName, query, phoneQuery]);
  }

  const filters = [];
  const params = [];
  if (firstName) {
    filters.push('FirstName LIKE ?');
    params.push(`%${firstName}%`);
  }
  if (lastName) {
    filters.push('LastName LIKE ?');
    params.push(`%${lastName}%`);
  }
  if (phone) {
    filters.push('Phone LIKE ?');
    params.push(`%${phone}%`);
  }

  return queryUserAccounts(filters, params);
}
