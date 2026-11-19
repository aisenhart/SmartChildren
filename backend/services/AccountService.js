import bcrypt from 'bcrypt';
import crypto from 'crypto';
import * as loginCredentials from '../repositories/DBInterfaceLoginCredentials.js';
import { findNames } from '../repositories/DBInterfaceProfiles.js';

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

// Seed data uses SHA2-256 hex hashes; new accounts should use bcrypt.
async function passwordMatches(password, stored) {
  if (stored.startsWith('$2')) return bcrypt.compare(password, stored);
  return crypto.createHash('sha256').update(password).digest('hex') === stored.toLowerCase();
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
  return {
    username: user.Username,
    role: user.Role,
    firstName: names.FirstName ?? '',
    lastName: names.LastName ?? '',
    mustChangePassword: !!user.MustChangePassword,
  };
}
