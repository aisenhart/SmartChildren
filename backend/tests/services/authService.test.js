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
  const shaHash = crypto.createHash('sha256').update('password').digest('hex');
  const bcryptHash = await bcrypt.hash('password', 4);
  let user;
  let caretaker;
  let staff;
  let queries;
  let failUpdate;

  t.mock.method(pool, 'execute', async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes('FROM USER_ACCOUNT a JOIN USER_LOGIN l')) {
      assert.match(sql, /a\.IsArchived = FALSE/);
      return [[user].filter(Boolean)];
    }
    if (sql === 'SELECT FirstName, LastName FROM CARETAKER_PROFILE WHERE Username = ?') {
      return [[caretaker].filter(Boolean)];
    }
    if (sql === 'SELECT FirstName, LastName FROM STAFF_PROFILE WHERE Username = ?') {
      return [[staff].filter(Boolean)];
    }
    if (sql.startsWith('UPDATE USER_LOGIN SET ')) {
      if (failUpdate) throw new Error('Database update failed');
      return [{}];
    }
    throw new Error(`Unexpected SQL: ${sql}`);
  });

  async function request(body) {
    const response = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }

  function reset() {
    user = { Username: 'alice', Role: 'Caretaker', PasswordHash: shaHash, MustChangePassword: 1 };
    caretaker = { FirstName: 'Alice', LastName: 'Smith' };
    staff = undefined;
    queries = [];
    failUpdate = false;
  }

  await t.test('logs in with a legacy SHA-256 hash and caretaker profile', async () => {
    reset();
    user.PasswordHash = shaHash.toUpperCase();
    assert.deepEqual(await request({ username: 'alice', password: 'password' }), {
      status: 200,
      body: { username: 'alice', role: 'Caretaker', firstName: 'Alice', lastName: 'Smith', mustChangePassword: true },
    });
    assert.equal(queries.length, 3);
    assert.match(queries[1].sql, /LastLoginOn = NOW\(\), FailedLoginAttempts = 0/);
    for (const { params } of queries) assert.deepEqual(params, ['alice']);
  });

  await t.test('logs in with bcrypt and falls back to the staff profile', async () => {
    reset();
    user.PasswordHash = bcryptHash;
    user.Role = 'Staff';
    user.MustChangePassword = 0;
    caretaker = undefined;
    staff = { FirstName: 'A', LastName: 'B' };
    assert.deepEqual(await request({ username: 'alice', password: 'password' }), {
      status: 200,
      body: { username: 'alice', role: 'Staff', firstName: 'A', lastName: 'B', mustChangePassword: false },
    });
    assert.equal(queries.length, 4);
  });

  await t.test('returns empty names when neither profile exists', async () => {
    reset();
    caretaker = undefined;
    const result = await request({ username: 'alice', password: 'password' });
    assert.equal(result.status, 200);
    assert.equal(result.body.firstName, '');
    assert.equal(result.body.lastName, '');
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
});
