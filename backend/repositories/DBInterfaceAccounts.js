import { pool } from '../db.js';

export async function createAccountRequest(request) {
  await pool.execute(
    `INSERT INTO USER_ACCOUNT_REQUEST
       (FirstName, LastName, Phone, MailingAddress, Email, RequestType, RequestedRole)
     VALUES (?, ?, ?, ?, ?, 'New', ?)`,
    [request.firstName, request.lastName, request.phone, request.mailingAddress, request.email, request.requestedRole]);
}

export async function getAccountRequestsQueue() {
  const [rows] = await pool.execute(
    `SELECT FirstName, LastName, Phone, MailingAddress, Email, RequestType, RequestedRole,
            CreatedOn, Status
     FROM USER_ACCOUNT_REQUEST
     WHERE Status = 'Pending'
     ORDER BY CreatedOn ASC`);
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

export async function approveUserAccountRequest(firstName, lastName, passwordHash) {
  return inTransaction(async (connection) => {
    const [requests] = await connection.execute(
      `SELECT FirstName, LastName, Phone, MailingAddress, Email, RequestedRole, CreatedOn
       FROM USER_ACCOUNT_REQUEST
       WHERE FirstName = ? AND LastName = ? AND RequestType = 'New' AND Status = 'Pending'
       ORDER BY CreatedOn ASC
       LIMIT 2 FOR UPDATE`,
      [firstName, lastName]);
    if (!requests.length) throw httpError(404, 'No pending account request was found for that name');
    if (requests.length > 1) throw httpError(409, 'More than one pending request matches that name');

    const request = requests[0];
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
      [username, request.Email, request.RequestedRole]);
    await connection.execute(
      'INSERT INTO USER_LOGIN (Username, PasswordHash, MustChangePassword) VALUES (?, ?, TRUE)',
      [username, passwordHash]);

    if (request.RequestedRole === 'Caretaker') {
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

    return {
      username,
      firstName: request.FirstName,
      lastName: request.LastName,
      email: request.Email,
      role: request.RequestedRole,
    };
  });
}

export async function rejectUserAccountRequest(firstName, lastName) {
  return inTransaction(async (connection) => {
    const [requests] = await connection.execute(
      `SELECT FirstName, LastName, CreatedOn
       FROM USER_ACCOUNT_REQUEST
       WHERE FirstName = ? AND LastName = ? AND RequestType = 'New' AND Status = 'Pending'
       ORDER BY CreatedOn ASC
       LIMIT 2 FOR UPDATE`,
      [firstName, lastName]);
    if (!requests.length) throw httpError(404, 'No pending account request was found for that name');
    if (requests.length > 1) throw httpError(409, 'More than one pending request matches that name');

    const request = requests[0];
    await connection.execute(
      `UPDATE USER_ACCOUNT_REQUEST SET Status = 'Rejected', ReviewedOn = NOW()
       WHERE FirstName = ? AND LastName = ? AND RequestType = 'New' AND CreatedOn = ?`,
      [request.FirstName, request.LastName, request.CreatedOn]);
  });
}

export async function archiveUserAccount(username) {
  return inTransaction(async (connection) => {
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
         WHERE cp.Username = ? AND cc.IsPrimaryCaretaker = TRUE AND cc.IsArchived = FALSE`,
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
  });
}

export async function updateUserProfile(username, phone, mailingAddress) {
  return inTransaction(async (connection) => {
    const [[account]] = await connection.execute(
      'SELECT Role, IsArchived FROM USER_ACCOUNT WHERE Username = ? FOR UPDATE', [username]);
    if (!account || account.IsArchived) throw httpError(404, 'Active user account was not found');

    if (account.Role === 'Caretaker') {
      const [result] = await connection.execute(
        'UPDATE CARETAKER_PROFILE SET Phone = ?, MailingAddress = ? WHERE Username = ?',
        [phone, mailingAddress, username]);
      if (!result.affectedRows) throw httpError(404, 'Caretaker profile was not found');
      return;
    }

    if (mailingAddress) throw httpError(400, 'Mailing addresses are only stored for caretaker profiles');
    const [result] = await connection.execute(
      'UPDATE STAFF_PROFILE SET Phone = ? WHERE Username = ?', [phone, username]);
    if (!result.affectedRows) throw httpError(404, 'Staff profile was not found');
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
  const filters = [];
  const params = [];
  if (query) {
    const phoneDigits = query.replace(/\D/g, '') || query;
    filters.push('(Username LIKE ? OR FirstName LIKE ? OR LastName LIKE ? OR Phone LIKE ? OR Email LIKE ?)');
    params.push(`%${query}%`, `%${query}%`, `%${query}%`, `%${phoneDigits}%`, `%${query}%`);
  } else if (firstName) {
    filters.push('FirstName LIKE ?');
    params.push(`%${firstName}%`);
  }
  if (!query && lastName) {
    filters.push('LastName LIKE ?');
    params.push(`%${lastName}%`);
  }
  if (!query && phone) {
    filters.push('Phone LIKE ?');
    params.push(`%${phone}%`);
  }

  return queryUserAccounts(filters, params);
}