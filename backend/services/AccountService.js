import bcrypt from 'bcrypt';
import crypto from 'crypto';
import * as loginCredentials from '../repositories/DBInterfaceLoginCredentials.js';
import * as accounts from '../repositories/DBInterfaceAccounts.js';
import { findNames } from '../repositories/DBInterfaceProfiles.js';

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeName(value, field) {
  const name = cleanText(value);
  const letterCount = (name.match(/\p{L}/gu) || []).length;
  if (name.length > 50 || letterCount < 2 || !/^[\p{L}\p{M}' -]+$/u.test(name)) {
    throw httpError(400, `${field} must contain at least two letters and use only letters, spaces, apostrophes, or hyphens`);
  }
  return name;
}

function normalizePhone(value) {
  const phone = cleanText(value);
  if (!/^(?:[1-9]\d{2}|\([1-9]\d{2}\))[ .-]?\d{3}[ .-]?\d{4}$/.test(phone)) {
    throw httpError(400, 'Phone number must contain 10 digits and no country code or extension');
  }
  return phone.replace(/\D/g, '');
}

function normalizeEmail(value) {
  const email = cleanText(value);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw httpError(400, 'A valid email address is required');
  }
  return email;
}

function normalizeAddress(value, required = false) {
  const address = cleanText(value);
  if ((required && !address) || address.length > 255) {
    throw httpError(400, 'A caretaker mailing address is required and must be 255 characters or fewer');
  }
  return address || null;
}

// Seed data uses SHA2-256 hex hashes; new accounts should use bcrypt.
async function passwordMatches(password, stored) {
  if (stored.startsWith('$2')) return bcrypt.compare(password, stored);
  return crypto.createHash('sha256').update(password).digest('hex') === stored.toLowerCase();
}

function isValidPassword(password) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{6,}$/.test(password);
}

export async function login(username, password) {
  if (!username || !password) throw httpError(400, 'Username and password are required');

  const user = await loginCredentials.findActiveUser(username);

  if (!user || !(await passwordMatches(password, user.PasswordHash))) {
    if (user) await loginCredentials.recordFailedLogin(username);
    throw httpError(401, 'The username or password is incorrect.');
  }

  await loginCredentials.recordSuccessfulLogin(username);
  const names = await findNames(username);
  const sessionToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
  await loginCredentials.createSession(username, tokenHash);

  return {
    username: user.Username,
    role: user.Role,
    firstName: names.FirstName ?? '',
    lastName: names.LastName ?? '',
    email: names.Email ?? user.Email ?? '',
    phone: names.Phone ?? '',
    address: names.MailingAddress ?? '',
    mustChangePassword: !!user.MustChangePassword,
    sessionToken,
  };
}

export async function changePassword(username, currentPassword, newPassword) {
  if (!username || !currentPassword || !newPassword) {
    throw httpError(400, 'Username, current password, and new password are required');
  }

  if (!isValidPassword(newPassword)) {
    throw httpError(400, 'New password must be at least 6 characters and include an uppercase letter, a lowercase letter, and a number');
  }

  const user = await loginCredentials.findActiveUser(username);

  if (!user || !(await passwordMatches(currentPassword, user.PasswordHash))) {
    throw httpError(401, 'The current password is incorrect.');
  }

  if (await passwordMatches(newPassword, user.PasswordHash)) {
    throw httpError(400, 'New password must be different from the current password');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await loginCredentials.updatePassword(username, passwordHash);
  return { message: 'Password changed successfully.' };
}

export async function logout(sessionToken) {
  if (typeof sessionToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(sessionToken)) {
    throw httpError(401, 'No active session');
  }

  const tokenHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
  await loginCredentials.deleteSession(tokenHash);
}

export async function requireAdministrator(sessionToken) {
  if (typeof sessionToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(sessionToken)) {
    throw httpError(401, 'Sign in as an administrator to continue');
  }
  const tokenHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
  const role = await loginCredentials.findSessionRole(tokenHash);
  if (!role) throw httpError(401, 'Your session has expired; please sign in again');
  if (role !== 'Administrator') throw httpError(403, 'Administrator access is required');
}

export async function getCurrentSession(sessionToken) {
  if (typeof sessionToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(sessionToken)) {
    throw httpError(401, 'No active session');
  }
  const tokenHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
  const user = await loginCredentials.findSessionUser(tokenHash);
  if (!user) throw httpError(401, 'Your session has expired; please sign in again');
  return {
    username: user.Username,
    role: user.Role,
    firstName: user.FirstName,
    lastName: user.LastName,
    email: user.Email || '',
    phone: user.Phone || '',
    address: user.MailingAddress || '',
    mustChangePassword: !!user.MustChangePassword,
  };
}

export async function createAccountRequest(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request)) {
    throw httpError(400, 'An account request is required');
  }
  const firstName = normalizeName(request.firstName, 'First name');
  const lastName = normalizeName(request.lastName, 'Last name');
  const requestedRole = cleanText(request.requestedRole);
  if (!['Caretaker', 'Staff'].includes(requestedRole)) {
    throw httpError(400, 'Requested role must be Caretaker or Staff');
  }
  await accounts.createAccountRequest({
    firstName,
    lastName,
    phone: normalizePhone(request.phone),
    mailingAddress: normalizeAddress(request.mailingAddress, requestedRole === 'Caretaker'),
    email: normalizeEmail(request.email),
    requestedRole,
  });
}

export async function getAccountRequestsQueue() {
  const requests = await accounts.getAccountRequestsQueue();
  return requests.map((request) => ({
    requestId: `${request.FirstName}-${request.LastName}-${new Date(request.CreatedOn).getTime()}`,
    firstName: request.FirstName,
    lastName: request.LastName,
    phone: request.Phone,
    mailingAddress: request.MailingAddress || '',
    email: request.Email,
    requestedRole: request.RequestedRole,
    requestDate: request.CreatedOn,
    type: request.RequestType,
    status: request.Status,
  }));
}

export async function approveUserAccountRequest(firstNameInput, lastNameInput) {
  const firstName = normalizeName(firstNameInput, 'First name');
  const lastName = normalizeName(lastNameInput, 'Last name');
  const temporaryPassword = `${crypto.randomBytes(9).toString('base64url')}Aa1`;
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  try {
    return {
      ...(await accounts.approveUserAccountRequest(firstName, lastName, passwordHash)),
      temporaryPassword,
    };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw httpError(409, 'A user with this name or username already exists');
    throw error;
  }
}

export async function rejectUserAccountRequest(firstNameInput, lastNameInput) {
  const firstName = normalizeName(firstNameInput, 'First name');
  const lastName = normalizeName(lastNameInput, 'Last name');
  await accounts.rejectUserAccountRequest(firstName, lastName);
}

export async function archiveUserAccount(usernameInput) {
  const username = cleanText(usernameInput);
  if (!username || username.length > 64) throw httpError(400, 'A valid username is required');
  await accounts.archiveUserAccount(username);
}

export async function updateUserProfile(usernameInput, phoneInput, addressInput) {
  const username = cleanText(usernameInput);
  if (!username || username.length > 64) throw httpError(400, 'A valid username is required');
  const phone = normalizePhone(phoneInput);
  const mailingAddress = normalizeAddress(addressInput);
  await accounts.updateUserProfile(username, phone, mailingAddress);
}

export async function getAllUserAccounts() {
  const users = await accounts.getAllUserAccounts();
  return users.map((user) => ({
    username: user.Username,
    firstName: user.FirstName,
    lastName: user.LastName,
    phone: user.Phone,
    email: user.Email,
    mailingAddress: user.MailingAddress || '',
    role: user.Role,
    isArchived: !!user.IsArchived,
    isPrimaryCaretaker: !!user.IsPrimaryCaretaker,
  }));
}

export async function searchUser(firstNameInput, lastNameInput, phoneInput, queryInput) {
  const firstName = cleanText(firstNameInput);
  const lastName = cleanText(lastNameInput);
  const phone = cleanText(phoneInput).replace(/\D/g, '');
  const query = cleanText(queryInput);
  if (firstName.length > 50 || lastName.length > 50 || phone.length > 10 || query.length > 254) {
    throw httpError(400, 'Search values exceed their allowed lengths');
  }
  if (!firstName && !lastName && !phone && !query) {
    throw httpError(400, 'At least one search value is required');
  }
  const users = await accounts.searchUser(firstName, lastName, phone, query);
  return users.map((user) => ({
    username: user.Username,
    firstName: user.FirstName,
    lastName: user.LastName,
    phone: user.Phone,
    email: user.Email,
    mailingAddress: user.MailingAddress || '',
    role: user.Role,
    isArchived: !!user.IsArchived,
    isPrimaryCaretaker: !!user.IsPrimaryCaretaker,
  }));
}