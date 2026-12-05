import bcrypt from 'bcrypt';
import crypto from 'crypto';
import * as loginCredentials from '../repositories/DBInterfaceLoginCredentials.js';
import * as accounts from '../repositories/DBInterfaceAccounts.js';
import { LoginChallenges } from './loginChallenges.js';

const challenges = new LoginChallenges();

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

// Earlier sessions were issued after password verification alone. Their hashes
// must never resolve as sessions completed with the verification challenge.
const hashVerifiedSession = (token) => crypto.createHash('sha256').update('verified-session:v1:').update(token).digest('hex');
const validToken = (token) => typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);
const generateToken = () => crypto.randomBytes(32).toString('base64url');
const challengeError = () => httpError(401, 'This code is invalid or expired. Try again or sign in for a new code.');

function printVerificationCode(username, code) {
  if (process.env.NODE_ENV === 'production') {
    throw httpError(503, 'Local sign-in verification is disabled in production');
  }
  console.log(`Smart Children sign-in code for ${JSON.stringify(username)}: ${code}`);
}

export async function login(username, password) {
  if (typeof username !== 'string' || !username || typeof password !== 'string' || !password) {
    throw httpError(400, 'Username and password are required');
  }
  const user = await loginCredentials.findActiveUser(username);
  if (!user || !(await passwordMatches(password, user.PasswordHash))) {
    if (user) await loginCredentials.recordFailedLogin(username);
    throw httpError(401, 'The username or password is incorrect.');
  }
  const { token, code } = challenges.start(user);
  try {
    printVerificationCode(user.Username, code);
  } catch (error) {
    challenges.cancel(token);
    throw error;
  }
  return token;
}

export async function resendCode(token) {
  const challenge = challenges.current(token);
  const user = await loginCredentials.findActiveUser(challenge.username);
  if (!user || user.Email !== challenge.email || user.PasswordHash !== challenge.passwordHash) {
    challenges.cancel(token);
    throw challengeError();
  }
  const code = challenges.renew(token);
  try {
    printVerificationCode(user.Username, code);
  } catch (error) {
    challenges.cancel(token);
    throw error;
  }
}

export async function verifyCode(token, code) {
  if (typeof code !== 'string' || !/^\d{4}$/.test(code)) throw httpError(400, 'Enter the four-digit verification code.');
  const challenge = challenges.consume(token, code);
  const sessionToken = generateToken();
  if (!await loginCredentials.createVerifiedSession(challenge, hashVerifiedSession(sessionToken))) throw challengeError();
  return { sessionToken, user: await getCurrentSession(sessionToken) };
}

export async function changePassword(token, currentPassword, newPassword) {
  const { username } = await getCurrentSession(token);
  if (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string' || !newPassword) {
    throw httpError(400, 'Current password and new password are required');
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
  if (!await loginCredentials.updatePassword(username, user.PasswordHash, passwordHash, hashVerifiedSession(token))) {
    throw httpError(409, 'The password changed during this request. Sign in again.');
  }
  challenges.cancelForUser(user.Username);
  return { message: 'Password changed successfully.' };
}

export async function logout(sessionToken, challengeToken) {
  challenges.cancel(challengeToken);
  if (validToken(sessionToken)) await loginCredentials.deleteSession(hashVerifiedSession(sessionToken));
}

export async function getCurrentSession(sessionToken) {
  if (!validToken(sessionToken)) {
    throw httpError(401, 'No active session');
  }
  const tokenHash = hashVerifiedSession(sessionToken);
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

function reviewType(value = 'New') {
  if (!['New', 'Remove'].includes(value)) throw httpError(400, 'Choose the new-account or removal queue');
  return value;
}

export async function getAccountRequestsQueue(type = 'New') {
  if (!['All', 'New', 'Remove'].includes(type)) throw httpError(400, 'Choose All, New or Remove for the account request queue');
  const requests = await accounts.getAccountRequestsQueue(type);
  return requests.map((request) => ({
    requestId: encodeURIComponent(JSON.stringify([request.FirstName, request.LastName, request.RequestTimestamp])),
    createdOn: request.RequestTimestamp,
    ...(request.Username ? { username: request.Username } : {}),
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

function requestTimestamp(value) {
  if (value === undefined) return undefined;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) {
    const iso = value.replace(' ', 'T') + '.000Z';
    const timestamp = new Date(iso);
    if (Number.isFinite(timestamp.getTime()) && timestamp.toISOString() === iso) return value;
  }
  throw httpError(400, 'Use the submission timestamp returned by the account request queue');
}

export async function generateTemporaryPassword() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let temporaryPassword;
  do {
    temporaryPassword = Array.from({ length: 36 }, () => alphabet[crypto.randomInt(alphabet.length)]).join('');
  } while (!isValidPassword(temporaryPassword));
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  return { temporaryPassword, passwordHash };
}

export async function approveUserAccountRequest(firstNameInput, lastNameInput, createdOnInput, type) {
  const firstName = normalizeName(firstNameInput, 'First name');
  const lastName = normalizeName(lastNameInput, 'Last name');
  const createdOn = requestTimestamp(createdOnInput);
  if (reviewType(type) === 'Remove') {
    const result = await accounts.approveRemovalRequest(firstName, lastName, createdOn);
    challenges.cancelForUser(result.username);
    return result;
  }
  const { temporaryPassword, passwordHash } = await generateTemporaryPassword();
  try {
    const account = await accounts.approveUserAccountRequest(firstName, lastName, createdOn, passwordHash);
    console.log(`Smart Children temporary password for ${JSON.stringify(account.username)}: ${temporaryPassword}`);
    return account;
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw httpError(409, 'A user with this name or username already exists');
    throw error;
  }
}

export async function rejectUserAccountRequest(firstNameInput, lastNameInput, createdOnInput, type) {
  const firstName = normalizeName(firstNameInput, 'First name');
  const lastName = normalizeName(lastNameInput, 'Last name');
  await accounts.rejectUserAccountRequest(firstName, lastName, requestTimestamp(createdOnInput), reviewType(type));
}

export async function requestAccountRemoval(username) {
  if (typeof username !== 'string' || !username || username.length > 64) throw httpError(400, 'A valid username is required');
  try {
    await accounts.requestAccountRemoval(username);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw httpError(409, 'Another request was recorded at the same time. Please retry.');
    throw error;
  }
}

export async function archiveUserAccount(usernameInput) {
  const username = cleanText(usernameInput);
  if (!username || username.length > 64) throw httpError(400, 'A valid username is required');
  await accounts.archiveUserAccount(username);
  challenges.cancelForUser(username);
}

export async function updateUserProfile(usernameInput, phoneInput, addressInput, emailInput) {
  const username = cleanText(usernameInput);
  if (!username || username.length > 64) throw httpError(400, 'A valid username is required');
  if ([phoneInput, addressInput, emailInput].every((field) => field === undefined)) throw httpError(400, 'Choose a contact field to update');
  const phone = phoneInput === undefined ? undefined : normalizePhone(phoneInput);
  const mailingAddress = addressInput === undefined ? undefined : normalizeAddress(addressInput, true);
  const email = emailInput === undefined ? undefined : normalizeEmail(emailInput);
  const emailChanged = await accounts.updateUserProfile(username, phone, mailingAddress, email);
  if (emailChanged) challenges.cancelForUser(username);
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
