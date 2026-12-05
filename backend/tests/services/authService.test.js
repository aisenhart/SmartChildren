import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import bcrypt from 'bcrypt';
import express from 'express';
import { pool } from '../../db.js';
import routes from '../../routes/index.js';
import { LoginChallenges } from '../../services/loginChallenges.js';

function captureCodes(t) {
  const output = [];
  t.mock.method(console, 'log', (...args) => output.push(args));
  return {
    count: () => output.length,
    latest(previousCount) {
      assert.equal(output.length, previousCount + 1);
      const args = output.at(-1);
      assert.equal(args.length, 1);
      const match = /^Smart Children sign-in code for "alice": (\d{4})$/.exec(args[0]);
      assert.ok(match, 'The console must contain only the username and four-digit code');
      return match[1];
    },
  };
}

test('local console verification and password changes', async (t) => {
  const codes = captureCodes(t);
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.message }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  t.after(() => pool.end());

  const initialHash = crypto.createHash('sha256').update('Password1').digest('hex').toUpperCase();
  const user = { Username: 'alice', Role: 'Staff', Email: 'alice@example.com', PasswordHash: initialHash,
    FirstName: 'Alice', LastName: 'Smith', MustChangePassword: 1, Phone: '2065550100' };
  const sessions = new Set();
  const queries = [];
  let failLookup = false;
  async function execute(sql, params = []) {
    queries.push(sql);
    if (sql.includes('FROM USER_ACCOUNT a JOIN USER_LOGIN l')) {
      if (failLookup) throw new Error('Database unavailable');
      return [[params[0] === user.Username ? user : undefined].filter(Boolean)];
    }
    if (sql.includes('FROM USER_SESSION us')) return [[sessions.has(params[0]) ? user : undefined].filter(Boolean)];
    if (sql.startsWith('INSERT INTO USER_SESSION')) {
      sessions.add(params[0]);
    } else if (sql.startsWith('DELETE FROM USER_SESSION WHERE TokenHash')) {
      sessions.delete(params[0]);
    } else if (sql.startsWith('UPDATE USER_LOGIN SET PasswordHash')) {
      assert.equal(params[2], user.PasswordHash);
      user.PasswordHash = params[0];
      user.MustChangePassword = 0;
    } else if (sql.startsWith('DELETE FROM USER_SESSION WHERE Username')) {
      for (const hash of sessions) if (hash !== params[1]) sessions.delete(hash);
    } else if (!sql.startsWith('UPDATE USER_LOGIN SET') && !sql.includes('WHERE ExpiresOn <=')) {
      throw new Error('Unexpected SQL ' + sql);
    }
    return [{ affectedRows: 1 }];
  }
  t.mock.method(pool, 'execute', execute);
  t.mock.method(pool, 'getConnection', async () => ({
    execute, beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release() {},
  }));

  async function request(path, body, cookie = '') {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
      method: body === undefined ? 'GET' : 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const cookies = response.headers.getSetCookie();
    return {
      status: response.status, body: response.status === 204 ? null : await response.json(), cookies,
      cookie: cookies.find((header) => /=[A-Za-z0-9_-]{43};/.test(header))?.split(';')[0],
    };
  }

  async function login(password = 'Password1') {
    const before = codes.count();
    const result = await request('/auth/login', { username: 'alice', password });
    assert.equal(result.status, 202);
    assert.deepEqual(result.body, { verificationRequired: true });
    assert.match(result.cookie, /^smart_children_challenge=/);
    assert.ok(result.cookies.some((header) => header.includes('HttpOnly') && header.includes('SameSite=Strict')));
    return { cookie: result.cookie, code: codes.latest(before) };
  }

  await t.test('rejects missing, unknown and incorrect credentials and propagates database failures', async () => {
    assert.equal((await request('/auth/login', { username: 'alice' })).status, 400);
    assert.equal((await request('/auth/login', { username: 'nobody', password: 'x' })).status, 401);
    assert.equal((await request('/auth/login', { username: 'alice', password: 'x' })).status, 401);
    assert.ok(queries.some((sql) => sql.includes('FailedLoginAttempts + 1')));
    failLookup = true;
    assert.equal((await request('/auth/login', { username: 'alice', password: 'Password1' })).status, 500);
    failLookup = false;
  });

  await t.test('verifies a single-use console code, gates protected roles, and changes only the session owner password', async () => {
    const earlierToken = crypto.randomBytes(32).toString('base64url');
    sessions.add(crypto.createHash('sha256').update(earlierToken).digest('hex'));
    assert.equal((await request('/auth/session', undefined, 'smart_children_verified_session=' + earlierToken)).status, 401);
    const { cookie, code } = await login();
    assert.equal((await request('/auth/session', undefined, cookie)).status, 401);
    assert.equal((await request('/staff/child-requests', undefined, cookie)).status, 401);
    const passwordChange = { username: 'another-account', currentPassword: 'Password1', newPassword: 'Updated123' };
    assert.equal((await request('/auth/change-password', passwordChange, cookie)).status, 401);
    const verified = await request('/auth/verify', { code }, cookie);
    assert.equal(verified.status, 200);
    assert.match(verified.cookie, /^smart_children_verified_session=/);
    assert.equal(verified.body.username, 'alice');
    assert.equal(verified.body.mustChangePassword, true);
    assert.equal((await request('/auth/verify', { code }, cookie)).status, 401);
    assert.equal((await request('/auth/session', undefined, verified.cookie)).body.username, 'alice');
    assert.equal((await request('/staff/child-requests', undefined, verified.cookie)).status, 403);
    assert.equal((await request('/auth/change-password', { ...passwordChange, currentPassword: 'bad' }, verified.cookie)).status, 401);
    assert.equal((await request('/auth/change-password', { ...passwordChange, newPassword: 'weak' }, verified.cookie)).status, 400);
    const pending = await login();
    sessions.add('another session');
    assert.equal((await request('/auth/change-password', passwordChange, verified.cookie)).status, 200);
    assert.ok(await bcrypt.compare('Updated123', user.PasswordHash));
    assert.equal((await request('/auth/session', undefined, verified.cookie)).body.mustChangePassword, false);
    assert.equal(sessions.size, 1);
    assert.equal((await request('/auth/verify', { code: pending.code }, pending.cookie)).status, 401);
    assert.equal((await request('/auth/logout', {}, verified.cookie)).status, 204);
    assert.equal((await request('/auth/session', undefined, verified.cookie)).status, 401);
  });

  await t.test('prints a replacement to the backend console after cooldown, replaces old codes and rejects expired or exhausted challenges', async () => {
    let now = Date.now();
    t.mock.method(Date, 'now', () => now);
    const { cookie, code } = await login('Updated123');
    assert.equal((await request('/auth/resend', {}, cookie)).status, 429);
    now += 30_001;
    const before = codes.count();
    assert.equal((await request('/auth/resend', {}, cookie)).status, 204);
    const replacement = codes.latest(before);
    assert.notEqual(replacement, code);
    for (let remaining = 5; remaining > 0; remaining--) {
      assert.equal((await request('/auth/verify', { code }, cookie)).status, 401);
    }
    assert.equal((await request('/auth/verify', { code: replacement }, cookie)).status, 401);
    const expiring = await login('Updated123');
    now += 5 * 60_000;
    assert.equal((await request('/auth/verify', { code: expiring.code }, expiring.cookie)).status, 401);
    const changed = await login('Updated123');
    user.Email = 'updated@example.com';
    assert.equal((await request('/auth/verify', { code: changed.code }, changed.cookie)).status, 401);
  });
  await t.test('production does not print verification codes', async () => {
    const before = codes.count();
    const environment = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      assert.equal((await request('/auth/login', { username: 'alice', password: 'Updated123' })).status, 503);
      assert.equal(codes.count(), before);
    } finally {
      if (environment === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = environment;
    }
  });
});

test('pending sign-ins are bounded and forgotten on restart or timeout', () => {
  let now = 0;
  const challenges = new LoginChallenges({ now: () => now, capacity: 1 });
  const user = { Username: 'Alice', Email: 'alice@example.com', PasswordHash: 'test-hash' };
  const first = challenges.start(user);
  assert.throws(() => challenges.start(user), { status: 429 });
  assert.throws(() => new LoginChallenges().consume(first.token, first.code), { status: 401 });
  now += 300_000;
  const next = challenges.start(user);
  assert.throws(() => challenges.consume(first.token, first.code), { status: 401 });
  challenges.cancelForUser('alice');
  assert.throws(() => challenges.consume(next.token, next.code), { status: 401 });
});
