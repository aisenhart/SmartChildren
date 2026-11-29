import * as AccountService from '../services/AccountService.js';

const SESSION_COOKIE = 'smart_children_session';
const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

function makeSessionCookie(value, maxAge) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${value}; Max-Age=${maxAge}; HttpOnly; SameSite=Strict; Path=/api${secure}`;
}

function readSessionToken(req) {
  const cookies = req.get('cookie') || '';
  for (const cookie of cookies.split(';')) {
    const [name, ...value] = cookie.trim().split('=');
    if (name === SESSION_COOKIE) return value.join('=');
  }
  return null;
}

export async function login(req, res) {
  const { sessionToken, ...user } = await AccountService.login(req.body?.username, req.body?.password);
  res.setHeader('Set-Cookie', makeSessionCookie(sessionToken, SESSION_MAX_AGE_SECONDS));
  res.json(user);
}

export async function logout(req, res) {
  const sessionToken = readSessionToken(req);
  try {
    if (sessionToken) await AccountService.logout(sessionToken);
  } finally {
    res.setHeader('Set-Cookie', makeSessionCookie('', 0));
  }
  res.status(204).end();
}

export async function getCurrentSession(req, res) {
  res.json(await AccountService.getCurrentSession(readSessionToken(req)));
}

export async function changePassword(req, res) {
  const result = await AccountService.changePassword(
    req.body?.username,
    req.body?.currentPassword,
    req.body?.newPassword,
  );
  res.json(result);
}

//admin calls
export async function requireAdministrator(req, _res, next) {
  try {
    await AccountService.requireAdministrator(readSessionToken(req));
    next();
  } catch (error) {
    next(error);
  }
}

export async function createAccountRequest(req, res) {
  await AccountService.createAccountRequest(req.body);
  res.status(201).end();
}

export async function getAccountRequestsQueue(_req, res) {
  res.json(await AccountService.getAccountRequestsQueue());
}

export async function approveUserAccountRequest(req, res) {
  const result = await AccountService.approveUserAccountRequest(
    req.body?.firstName,
    req.body?.lastName,
  );
  res.json(result);
}

export async function rejectUserAccountRequest(req, res) {
  await AccountService.rejectUserAccountRequest(
    req.body?.firstName,
    req.body?.lastName,
  );
  res.status(204).end();
}

export async function archiveUserAccount(req, res) {
  await AccountService.archiveUserAccount(req.params.username);
  res.status(204).end();
}

export async function updateUserProfile(req, res) {
  await AccountService.updateUserProfile(
    req.params.username,
    req.body?.phone,
    req.body?.mailingAddress,
  );
  res.status(204).end();
}

export async function searchUser(req, res) {
  res.json(await AccountService.searchUser(
    req.query.firstName,
    req.query.lastName,
    req.query.phone,
    req.query.q,
  ));
}