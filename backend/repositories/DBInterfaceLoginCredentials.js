import { pool } from '../db.js';

export async function findActiveUser(username) {
  const [[user]] = await pool.execute(
    `SELECT a.Username, a.Role, l.PasswordHash, l.MustChangePassword
     FROM USER_ACCOUNT a JOIN USER_LOGIN l ON l.Username = a.Username
     WHERE a.Username = ? AND a.IsArchived = FALSE`, [username]);
  return user;
}

export async function recordFailedLogin(username) {
  await pool.execute(
    'UPDATE USER_LOGIN SET FailedLoginAttempts = FailedLoginAttempts + 1 WHERE Username = ?', [username]);
}

export async function recordSuccessfulLogin(username) {
  await pool.execute(
    'UPDATE USER_LOGIN SET LastLoginOn = NOW(), FailedLoginAttempts = 0 WHERE Username = ?', [username]);
}
