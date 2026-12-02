import { pool } from '../db.js';

export async function findActiveUser(username) {
  const [[user]] = await pool.execute(
    `SELECT a.Username, a.Role, a.Email, l.PasswordHash, l.MustChangePassword
     FROM USER_ACCOUNT a JOIN USER_LOGIN l ON l.Username = a.Username
     WHERE a.Username = ? AND a.IsArchived = FALSE`, [username]);
  return user;
}

export async function recordFailedLogin(username) {
  await pool.execute(
    'UPDATE USER_LOGIN SET FailedLoginAttempts = FailedLoginAttempts + 1 WHERE Username = ?', [username]);
}

export async function updatePassword(username, previousHash, passwordHash, sessionHash) {
  return transaction(async (connection) => {
    const [result] = await connection.execute(
      'UPDATE USER_LOGIN SET PasswordHash = ?, MustChangePassword = FALSE WHERE Username = ? AND BINARY PasswordHash = ?',
      [passwordHash, username, previousHash]);
    if (!result.affectedRows) return false;
    await connection.execute('DELETE FROM USER_SESSION WHERE Username = ? AND TokenHash <> ?', [username, sessionHash]);
    return true;
  });
}

async function transaction(action) {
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

export async function createVerifiedSession(challenge, sessionHash) {
  return transaction(async (connection) => {
    const [[user]] = await connection.execute(
      `SELECT a.Email, l.PasswordHash FROM USER_ACCOUNT a JOIN USER_LOGIN l ON l.Username = a.Username
       WHERE a.Username = ? AND a.IsArchived = FALSE FOR UPDATE`, [challenge.username]);
    if (!user || user.Email !== challenge.email || user.PasswordHash !== challenge.passwordHash) return false;
    await connection.execute('DELETE FROM USER_SESSION WHERE ExpiresOn <= UTC_TIMESTAMP()');
    await connection.execute(
      `INSERT INTO USER_SESSION (TokenHash, Username, ExpiresOn)
       VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 8 HOUR)`, [sessionHash, challenge.username]);
    await connection.execute(
      'UPDATE USER_LOGIN SET LastLoginOn = NOW(), FailedLoginAttempts = 0 WHERE Username = ?', [challenge.username]);
    return true;
  });
}

export async function deleteSession(tokenHash) {
  await pool.execute('DELETE FROM USER_SESSION WHERE TokenHash = ?', [tokenHash]);
}

export async function findSessionUser(tokenHash) {
  const [[user]] = await pool.execute(
    `SELECT a.Username, a.Role, l.MustChangePassword,
            COALESCE(c.FirstName, s.FirstName, '') AS FirstName,
            COALESCE(c.LastName, s.LastName, '') AS LastName,
            COALESCE(c.Email, a.Email, '') AS Email,
            COALESCE(c.Phone, s.Phone, '') AS Phone,
            COALESCE(c.MailingAddress, '') AS MailingAddress
     FROM USER_SESSION us
     JOIN USER_ACCOUNT a ON a.Username = us.Username
     JOIN USER_LOGIN l ON l.Username = a.Username
     LEFT JOIN CARETAKER_PROFILE c ON c.Username = a.Username
     LEFT JOIN STAFF_PROFILE s ON s.Username = a.Username
     WHERE us.TokenHash = ? AND us.ExpiresOn > UTC_TIMESTAMP() AND a.IsArchived = FALSE`,
    [tokenHash]);
  return user;
}
