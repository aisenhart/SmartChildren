import { pool } from '../db.js';

export async function findNames(username) {
  const [[caretaker]] = await pool.execute(
    `SELECT FirstName, LastName, Email, Phone, MailingAddress
     FROM CARETAKER_PROFILE WHERE Username = ?`, [username]);
  if (caretaker) return caretaker;
  const [[staff]] = await pool.execute(
    'SELECT FirstName, LastName FROM STAFF_PROFILE WHERE Username = ?', [username]);
  return staff || {};
}
