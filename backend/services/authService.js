import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { pool } from '../db.js';

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

// Seed data uses SHA2-256 hex hashes; new accounts should use bcrypt.
async function passwordMatches(password, stored) {
  if (stored.startsWith('$2')) return bcrypt.compare(password, stored);
  return crypto.createHash('sha256').update(password).digest('hex') === stored.toLowerCase();
}

async function findNames(username) {
  const [[caretaker]] = await pool.execute(
    'SELECT FirstName, LastName FROM CARETAKER_PROFILE WHERE Username = ?', [username]);
  if (caretaker) return caretaker;
  const [[staff]] = await pool.execute(
    'SELECT FirstName, LastName FROM STAFF_PROFILE WHERE Username = ?', [username]);
  return staff || {};
}

export async function login(username, password) {
  if (!username || !password) throw httpError(400, 'Username and password are required');

  const [[user]] = await pool.execute(
    `SELECT a.Username, a.Role, l.PasswordHash, l.MustChangePassword
     FROM USER_ACCOUNT a JOIN USER_LOGIN l ON l.Username = a.Username
     WHERE a.Username = ? AND a.IsArchived = FALSE`, [username]);

  if (!user || !(await passwordMatches(password, user.PasswordHash))) {
    if (user) await pool.execute(
      'UPDATE USER_LOGIN SET FailedLoginAttempts = FailedLoginAttempts + 1 WHERE Username = ?', [username]);
    throw httpError(401, 'The username or password is incorrect.');
  }

  await pool.execute(
    'UPDATE USER_LOGIN SET LastLoginOn = NOW(), FailedLoginAttempts = 0 WHERE Username = ?', [username]);
  const names = await findNames(username);
  return {
    username: user.Username,
    role: user.Role,
    firstName: names.FirstName ?? '',
    lastName: names.LastName ?? '',
    mustChangePassword: !!user.MustChangePassword,
  };
}
