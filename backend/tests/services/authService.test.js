import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import bcrypt from 'bcrypt';
import express from 'express';
import { pool } from '../../db.js';
import routes from '../../routes/index.js';

test('login endpoint preserves authentication behavior', async (t) => {
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((err) => err ? reject(err) : resolve());
  }));
  t.after(() => pool.end());

  const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth/login`;
  const logoutUrl = `http://127.0.0.1:${server.address().port}/api/auth/logout`;
  const sessionUrl = `http://127.0.0.1:${server.address().port}/api/auth/session`;
  const changePasswordUrl = `http://127.0.0.1:${server.address().port}/api/auth/change-password`;
  const shaHash = crypto.createHash('sha256').update('password').digest('hex');
  const bcryptHash = await bcrypt.hash('password', 4);
  let user;
  let caretaker;
  let staff;
  let sessionUser;
  let queries;
  let failUpdate;

  t.mock.method(pool, 'execute', async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes('FROM USER_ACCOUNT a JOIN USER_LOGIN l')) {
      assert.match(sql, /a\.IsArchived = FALSE/);
      return [[user].filter(Boolean)];
    }
    if (sql.includes('FROM USER_SESSION us')) return [[sessionUser].filter(Boolean)];
    if (sql.includes('FROM CARETAKER_PROFILE WHERE Username = ?')) {
      return [[caretaker].filter(Boolean)];
    }
    if (sql === 'SELECT FirstName, LastName FROM STAFF_PROFILE WHERE Username = ?') {
      return [[staff].filter(Boolean)];
    }
    if (sql.startsWith('DELETE FROM USER_SESSION WHERE ExpiresOn')) return [{}];
    if (sql.startsWith('INSERT INTO USER_SESSION')) return [{}];
    if (sql === 'DELETE FROM USER_SESSION WHERE TokenHash = ?') return [{}];
    if (sql.startsWith('UPDATE USER_LOGIN SET ')) {
      if (failUpdate) throw new Error('Database update failed');
      return [{}];
    }
    throw new Error(`Unexpected SQL: ${sql}`);
  });

  async function request(body, url = baseUrl, headers = {}, method = 'POST') {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = {
      status: response.status,
      body: response.status === 204 ? null : await response.json(),
    };
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) result.setCookie = setCookie;
    return result;
  }

  function reset() {
    user = { Username: 'alice', Role: 'Caretaker', PasswordHash: shaHash, MustChangePassword: 1 };
    caretaker = {
      FirstName: 'Alice', LastName: 'Smith', Email: 'alice@example.com',
      Phone: '2145550101', MailingAddress: '1 Main Street',
    };
    staff = undefined;
    sessionUser = undefined;
    queries = [];
    failUpdate = false;
  }

  await t.test('logs in with a legacy SHA-256 hash and caretaker profile', async () => {
    reset();
    user.PasswordHash = shaHash.toUpperCase();
    const result = await request({ username: 'alice', password: 'password' });
    assert.deepEqual(result.body, {
      username: 'alice', role: 'Caretaker', firstName: 'Alice', lastName: 'Smith', mustChangePassword: true,
      email: 'alice@example.com', phone: '2145550101', address: '1 Main Street',
    });
    assert.match(result.setCookie, /^smart_children_session=[A-Za-z0-9_-]{43};/);
    assert.match(result.setCookie, /HttpOnly/);
    assert.equal(queries.length, 5);
    assert.match(queries[1].sql, /LastLoginOn = NOW\(\), FailedLoginAttempts = 0/);
    for (const { params } of queries.slice(0, 3)) assert.deepEqual(params, ['alice']);
    assert.match(queries[4].sql, /INSERT INTO USER_SESSION/);
    assert.match(queries[4].params[0], /^[a-f0-9]{64}$/);
    assert.equal(queries[4].params[1], 'alice');
  });

  await t.test('logs in with bcrypt and falls back to the staff profile', async () => {
    reset();
    user.PasswordHash = bcryptHash;
    user.Role = 'Staff';
    user.MustChangePassword = 0;
    caretaker = undefined;
    staff = { FirstName: 'A', LastName: 'B' };
    const result = await request({ username: 'alice', password: 'password' });
    assert.deepEqual(result.body, {
      username: 'alice', role: 'Staff', firstName: 'A', lastName: 'B', mustChangePassword: false,
      email: '', phone: '', address: '',
    });
    assert.equal(queries.length, 6);
  });

  await t.test('returns empty names when neither profile exists', async () => {
    reset();
    caretaker = undefined;
    const result = await request({ username: 'alice', password: 'password' });
    assert.equal(result.status, 200);
    assert.equal(result.body.firstName, '');
    assert.equal(result.body.lastName, '');
    assert.equal(queries.length, 6);
  });

  await t.test('rejects missing credentials without querying the database', async () => {
    reset();
    assert.deepEqual(await request({ username: 'alice' }), {
      status: 400,
      body: { error: 'Username and password are required' },
    });
    assert.equal(queries.length, 0);
  });

  await t.test('rejects unknown or archived users without updating login attempts', async () => {
    reset();
    user = undefined;
    assert.deepEqual(await request({ username: 'alice', password: 'wrong' }), {
      status: 401,
      body: { error: 'The username or password is incorrect.' },
    });
    assert.equal(queries.length, 1);
  });

  await t.test('increments failed attempts for incorrect passwords', async () => {
    reset();
    assert.deepEqual(await request({ username: 'alice', password: 'wrong' }), {
      status: 401,
      body: { error: 'The username or password is incorrect.' },
    });
    assert.equal(queries.length, 2);
    assert.match(queries[1].sql, /FailedLoginAttempts = FailedLoginAttempts \+ 1/);
  });

  await t.test('propagates database failures instead of reporting login success', async () => {
    reset();
    failUpdate = true;
    assert.deepEqual(await request({ username: 'alice', password: 'password' }), {
      status: 500,
      body: { error: 'Server error' },
    });
  });

  await t.test('revokes the server session and clears its cookie on logout', async () => {
    reset();
    const sessionToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
    const result = await request({}, logoutUrl, {
      Cookie: `smart_children_session=${sessionToken}`,
    });

    assert.equal(result.status, 204);
    assert.equal(result.body, null);
    assert.deepEqual(queries, [{
      sql: 'DELETE FROM USER_SESSION WHERE TokenHash = ?',
      params: [tokenHash],
    }]);
    assert.match(result.setCookie, /Max-Age=0/);
  });

  await t.test('restores the authenticated user from the HttpOnly session cookie', async () => {
    reset();
    sessionUser = {
      Username: 'alice', Role: 'Caretaker', FirstName: 'Alice', LastName: 'Smith', MustChangePassword: 1,
    };
    const result = await request(undefined, sessionUrl, {
      Cookie: 'smart_children_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    }, 'GET');

    assert.deepEqual(result, {
      status: 200,
      body: {
        username: 'alice', role: 'Caretaker', firstName: 'Alice', lastName: 'Smith', mustChangePassword: true,
        email: '', phone: '', address: '',
      },
    });
    assert.equal(queries.length, 1);
    assert.match(queries[0].sql, /ExpiresOn > UTC_TIMESTAMP\(\)/);
  });

  await t.test('changes the password and clears the first-login flag', async () => {
    reset();
    const result = await request({
      username: 'alice',
      currentPassword: 'password',
      newPassword: 'NewPassword1',
    }, changePasswordUrl);

    assert.deepEqual(result, {
      status: 200,
      body: { message: 'Password changed successfully.' },
    });
    assert.equal(queries.length, 2);
    assert.match(queries[1].sql, /PasswordHash = \?, MustChangePassword = FALSE/);
    assert.match(queries[1].params[0], /^\$2/);
    assert.equal(queries[1].params[1], 'alice');
  });

  await t.test('rejects a wrong current password without updating credentials', async () => {
    reset();
    assert.deepEqual(await request({
      username: 'alice',
      currentPassword: 'wrong',
      newPassword: 'NewPassword1',
    }, changePasswordUrl), {
      status: 401,
      body: { error: 'The current password is incorrect.' },
    });
    assert.equal(queries.length, 1);
  });

  await t.test('rejects a weak new password before querying the database', async () => {
    reset();
    assert.equal((await request({
      username: 'alice',
      currentPassword: 'password',
      newPassword: 'weak',
    }, changePasswordUrl)).status, 400);
    assert.equal(queries.length, 0);
  });
});
