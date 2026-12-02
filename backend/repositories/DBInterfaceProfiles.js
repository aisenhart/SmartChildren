import { pool } from '../db.js';

export async function lockMatchingCaretaker(connection, { firstName, lastName, email, phone, mailingAddress }) {
  const [[profile]] = await connection.execute(
    `SELECT Username, FirstName, LastName, IsArchived, Phone, Email, MailingAddress
     FROM CARETAKER_PROFILE WHERE FirstName = ? AND LastName = ? FOR UPDATE`, [firstName, lastName]);
  if (!profile) return null;
  if (profile.IsArchived) throw Object.assign(new Error('This caretaker profile is archived'), { status: 409 });

  const text = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const digits = (value) => String(value ?? '').replace(/\D/g, '');
  if (!email || !phone || !mailingAddress || text(email) !== text(profile.Email) ||
      digits(phone) !== digits(profile.Phone) || text(mailingAddress) !== text(profile.MailingAddress)) {
    throw Object.assign(new Error('A caretaker with this name has different contact details. Ask an administrator to verify the profile'), { status: 409 });
  }
  return profile;
}

export async function findNames(username) {
  const [[caretaker]] = await pool.execute(
    `SELECT FirstName, LastName, Email, Phone, MailingAddress
     FROM CARETAKER_PROFILE WHERE Username = ?`, [username]);
  if (caretaker) return caretaker;
  const [[staff]] = await pool.execute(
    'SELECT FirstName, LastName FROM STAFF_PROFILE WHERE Username = ?', [username]);
  return staff || {};
}
