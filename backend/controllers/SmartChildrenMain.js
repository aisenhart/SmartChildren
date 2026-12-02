import * as AccountService from '../services/AccountService.js';
import * as ChildEnrollmentService from '../services/ChildEnrollmentService.js';

const SESSION_COOKIE = 'smart_children_verified_session';
const CHALLENGE_COOKIE = 'smart_children_challenge';
const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

function makeCookie(req, name, value, maxAge) {
  const secure = req.secure || process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${name}=${value}; Max-Age=${maxAge}; HttpOnly; SameSite=Strict; Path=/api${secure}`;
}

function readCookie(req, cookieName) {
  const cookies = req.get('cookie') || '';
  for (const cookie of cookies.split(';')) {
    const [name, ...value] = cookie.trim().split('=');
    if (name === cookieName) return value.join('=');
  }
  return null;
}

export async function login(req, res) {
  const token = await AccountService.login(req.body?.username, req.body?.password);
  await AccountService.logout(readCookie(req, SESSION_COOKIE), readCookie(req, CHALLENGE_COOKIE));
  res.setHeader('Set-Cookie', [makeCookie(req, CHALLENGE_COOKIE, token, 300), makeCookie(req, SESSION_COOKIE, '', 0)]);
  res.status(202).json({ verificationRequired: true });
}

export async function verifyCode(req, res) {
  const { sessionToken, user } = await AccountService.verifyCode(readCookie(req, CHALLENGE_COOKIE), req.body?.code);
  res.setHeader('Set-Cookie', [makeCookie(req, SESSION_COOKIE, sessionToken, SESSION_MAX_AGE_SECONDS), makeCookie(req, CHALLENGE_COOKIE, '', 0)]);
  res.json(user);
}

export async function resendCode(req, res) {
  const token = readCookie(req, CHALLENGE_COOKIE);
  await AccountService.resendCode(token);
  res.setHeader('Set-Cookie', makeCookie(req, CHALLENGE_COOKIE, token, 300));
  res.status(204).end();
}

export async function logout(req, res) {
  try {
    await AccountService.logout(readCookie(req, SESSION_COOKIE), readCookie(req, CHALLENGE_COOKIE));
  } finally {
    res.setHeader('Set-Cookie', [makeCookie(req, SESSION_COOKIE, '', 0), makeCookie(req, CHALLENGE_COOKIE, '', 0)]);
  }
  res.status(204).end();
}

export async function getCurrentSession(req, res) {
  res.json(await AccountService.getCurrentSession(readCookie(req, SESSION_COOKIE)));
}

export async function changePassword(req, res) {
  const result = await AccountService.changePassword(
    readCookie(req, SESSION_COOKIE),
    req.body?.currentPassword,
    req.body?.newPassword,
  );
  res.json(result);
}

function requireRoles(...roles) {
  return async (req, _res, next) => {
    try {
      const user = await AccountService.getCurrentSession(readCookie(req, SESSION_COOKIE));
      if (user.mustChangePassword) throw AccountService.httpError(403, 'Change your temporary password to continue');
      if (!roles.includes(user.role)) {
        const roleName = roles.length === 1 ? roles[0] : 'staff';
        throw AccountService.httpError(403, `${roleName} access is required`);
      }
      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const requireAdministrator = requireRoles('Administrator');
export const requireCaretaker = requireRoles('Caretaker');
export const requireStaff = requireRoles('Staff');
export const requireMember = requireRoles('Caretaker', 'Staff');

export async function createAccountRequest(req, res) {
  await AccountService.createAccountRequest(req.body);
  res.status(201).end();
}

export async function getAccountRequestsQueue(req, res) {
  res.json(await AccountService.getAccountRequestsQueue(req.query.type));
}

export async function approveUserAccountRequest(req, res) {
  const result = await AccountService.approveUserAccountRequest(
    req.body?.firstName,
    req.body?.lastName,
    req.body?.createdOn,
    req.body?.type,
  );
  res.json(result);
}

export async function rejectUserAccountRequest(req, res) {
  await AccountService.rejectUserAccountRequest(
    req.body?.firstName,
    req.body?.lastName,
    req.body?.createdOn,
    req.body?.type,
  );
  res.status(204).end();
}

export async function requestOwnRemoval(req, res) {
  await AccountService.requestAccountRemoval(req.user.username);
  res.status(204).end();
}

export async function requestUserRemoval(req, res) {
  await AccountService.requestAccountRemoval(req.params.username);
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
    req.body?.email,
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

export async function getAllUserAccounts(_req, res) {
  res.json(await AccountService.getAllUserAccounts());
}

export async function createChildEnrollmentRequest(req, res) {
  const result = await ChildEnrollmentService.createChildEnrollmentRequest(req.body, req.user.username);
  res.status(201).json(result);
}

export async function searchChild(req, res) {
  res.json(await ChildEnrollmentService.searchChild(
    req.user.username,
    req.query.firstName,
    req.query.lastName,
  ));
}

export async function getChild(req, res) {
  res.json(await ChildEnrollmentService.getChild(
    req.user.username,
    req.params.firstName,
    req.params.lastName,
  ));
}

export async function addAuthorizedCaretaker(req, res) {
  const result = await ChildEnrollmentService.addAuthorizedCaretaker(
    req.user.username,
    req.params.firstName,
    req.params.lastName,
    req.body?.caretaker,
  );
  res.status(201).json(result);
}

export async function removeAuthorizedCaretaker(req, res) {
  await ChildEnrollmentService.removeAuthorizedCaretaker(
    req.user.username,
    req.params.firstName,
    req.params.lastName,
    req.params.caretakerFirstName,
    req.params.caretakerLastName,
  );
  res.status(204).end();
}

export async function requestChildRemoval(req, res) {
  const result = await ChildEnrollmentService.requestChildRemoval(
    req.user.username,
    req.params.firstName,
    req.params.lastName,
  );
  res.status(201).json(result);
}

export async function getChildRequestsQueue(_req, res) {
  res.json(await ChildEnrollmentService.getChildRequestsQueue());
}

export async function processChildEnrollment(req, res) {
  res.json(await ChildEnrollmentService.processChildEnrollment(
    req.params.requestId,
    req.body?.status,
  ));
}