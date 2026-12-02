import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import bcrypt from 'bcrypt';
import express from 'express';
import { pool } from '../../db.js';
import routes from '../../routes/index.js';

test('account request and administrator endpoints', async (t) => {
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  t.after(() => pool.end());

  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  const sessionToken = crypto.randomBytes(32).toString('base64url');
  const sessionCookie = `smart_children_session=${sessionToken}`;
  let sessionRole;
  let queryHandler;
  let transactionHandler;
  const queries = [];
  const transactionQueries = [];

  t.mock.method(pool, 'execute', async (sql, params = []) => {
    queries.push({ sql, params });
    if (sql.includes('FROM USER_SESSION s')) {
      return [[sessionRole ? { Role: sessionRole } : undefined].filter(Boolean)];
    }
    if (queryHandler) return queryHandler(sql, params);
    throw new Error(`Unexpected SQL: ${sql}`);
  });

  t.mock.method(pool, 'getConnection', async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    execute: async (sql, params = []) => {
      transactionQueries.push({ sql, params });
      if (transactionHandler) return transactionHandler(sql, params);
      throw new Error(`Unexpected transaction SQL: ${sql}`);
    },
  }));

  async function request(method, path, body, includeSession = false) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(includeSession ? { Cookie: sessionCookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return {
      status: response.status,
      body: response.headers.get('content-type')?.includes('application/json')
        ? await response.json()
        : null,
    };
  }

  await t.test('validates and stores a public account request', async () => {
    queryHandler = (sql, params) => {
      assert.match(sql, /INSERT INTO USER_ACCOUNT_REQUEST/);
      return [{ affectedRows: 1 }];
    };
    assert.deepEqual(await request('POST', '/account-requests', {
      firstName: 'Mary',
      lastName: 'Pepper',
      phone: '469-555-0102',
      mailingAddress: '123 Main Street, Dallas, TX 75201',
      email: 'mary@example.com',
      requestedRole: 'Caretaker',
    }), { status: 201, body: null });
    assert.deepEqual(queries.at(-1).params, [
      'Mary', 'Pepper', '4695550102', '123 Main Street, Dallas, TX 75201', 'mary@example.com', 'Caretaker',
    ]);

    const beforeInvalid = queries.length;
    assert.equal((await request('POST', '/account-requests', {
      firstName: 'Mary', lastName: 'Pepper', phone: '123', email: 'bad', requestedRole: 'Caretaker',
    })).status, 400);
    assert.equal(queries.length, beforeInvalid);
  });

  await t.test('requires an administrator session for the request queue', async () => {
    assert.equal((await request('GET', '/admin/account-requests')).status, 401);
    sessionRole = 'Staff';
    assert.equal((await request('GET', '/admin/account-requests', undefined, true)).status, 403);

    sessionRole = 'Administrator';
    queryHandler = (sql) => {
      assert.match(sql, /FROM USER_ACCOUNT_REQUEST/);
      return [[{
        FirstName: 'Mary', LastName: 'Pepper', Phone: '4695550102',
        MailingAddress: '123 Main Street, Dallas, TX 75201', Email: 'mary@example.com',
        RequestType: 'New', RequestedRole: 'Caretaker', CreatedOn: new Date('2026-11-29T12:00:00Z'), Status: 'Pending',
      }]];
    };
    const result = await request('GET', '/admin/account-requests', undefined, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body[0], {
      requestId: `Mary-Pepper-${new Date('2026-11-29T12:00:00Z').getTime()}`,
      firstName: 'Mary', lastName: 'Pepper', phone: '4695550102',
      mailingAddress: '123 Main Street, Dallas, TX 75201', email: 'mary@example.com',
      requestedRole: 'Caretaker', requestDate: '2026-11-29T12:00:00.000Z', type: 'New', status: 'Pending',
    });
  });

  await t.test('approves one request transactionally and returns generated credentials', async () => {
    sessionRole = 'Administrator';
    const createdOn = new Date('2026-11-29T12:00:00Z');
    let storedPasswordHash;
    transactionHandler = (sql, params) => {
      if (sql.includes('FROM USER_ACCOUNT_REQUEST')) {
        return [[{
          FirstName: 'Mary', LastName: 'Pepper', Phone: '4695550102',
          MailingAddress: '123 Main Street, Dallas, TX 75201', Email: 'mary@example.com',
          RequestedRole: 'Caretaker', CreatedOn: createdOn,
        }]];
      }
      if (sql.startsWith('SELECT Username FROM USER_ACCOUNT')) return [[]];
      if (sql.startsWith('INSERT INTO USER_LOGIN')) storedPasswordHash = params[1];
      return [{ affectedRows: 1 }];
    };

    const result = await request('POST', '/admin/account-requests/approve', {
      firstName: 'Mary', lastName: 'Pepper',
    }, true);
    assert.equal(result.status, 200);
    assert.match(result.body.username, /^mpepper\d{2}$/);
    assert.ok(result.body.temporaryPassword);
    assert.equal(await bcrypt.compare(result.body.temporaryPassword, storedPasswordHash), true);
    assert.ok(transactionQueries.some(({ sql }) => sql.includes("MustChangePassword) VALUES (?, ?, TRUE)")));
    assert.ok(transactionQueries.some(({ sql }) => sql.includes("SET Status = 'Approved'")));
  });

  await t.test('archives a non-admin user and revokes their sessions', async () => {
    sessionRole = 'Administrator';
    transactionHandler = (sql) => {
      if (sql.startsWith('SELECT Role, IsArchived')) return [[{ Role: 'Staff', IsArchived: 0 }]];
      return [{ affectedRows: 1 }];
    };
    const result = await request('PATCH', '/admin/accounts/amorgan23/archive', {}, true);
    assert.deepEqual(result, { status: 204, body: null });
    assert.ok(transactionQueries.some(({ sql }) => sql.includes('SET IsArchived = TRUE')));
    assert.ok(transactionQueries.some(({ sql }) => sql.includes('DELETE FROM USER_SESSION')));
  });

  await t.test('updates a caretaker profile and searches accounts', async () => {
    sessionRole = 'Administrator';
    transactionHandler = (sql) => {
      if (sql.startsWith('SELECT Role, IsArchived')) return [[{ Role: 'Caretaker', IsArchived: 0 }]];
      return [{ affectedRows: 1 }];
    };
    assert.deepEqual(await request('PATCH', '/admin/accounts/jrivera44/profile', {
      phone: '469-555-0102', mailingAddress: '123 Main Street, Dallas, TX 75201',
    }, true), { status: 204, body: null });
    assert.ok(transactionQueries.some(({ sql, params }) =>
      sql.includes('UPDATE CARETAKER_PROFILE') && params[0] === '4695550102'));

    queryHandler = (sql, params) => {
      assert.match(sql, /UNION ALL/);
      return [[{
        Username: 'jrivera44', Role: 'Caretaker', Email: 'jordan@example.com', IsArchived: 0,
        FirstName: 'Jordan', LastName: 'Rivera', Phone: '4695550102', MailingAddress: '123 Main Street',
      }]];
    };
    const result = await request('GET', '/admin/accounts/search?firstName=Jordan&phone=469-555', undefined, true);
    assert.equal(result.status, 200);
    assert.equal(result.body[0].username, 'jrivera44');
    assert.deepEqual(queries.at(-1).params, ['%Jordan%', '%469555%']);
  });

  await t.test('loads the initial account list from its dedicated endpoint', async () => {
    sessionRole = 'Administrator';
    queryHandler = (sql, params) => {
      assert.match(sql, /UNION ALL/);
      assert.doesNotMatch(sql, /\) AS users\s+WHERE/);
      assert.deepEqual(params, []);
      return [[{
        Username: 'jrivera44', Role: 'Caretaker', Email: 'jordan@example.com', IsArchived: 0,
        FirstName: 'Jordan', LastName: 'Rivera', Phone: '4695550102',
        MailingAddress: '123 Main Street', IsPrimaryCaretaker: 1,
      }]];
    };
    const result = await request('GET', '/admin/accounts', undefined, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body[0], {
      username: 'jrivera44', firstName: 'Jordan', lastName: 'Rivera', phone: '4695550102',
      email: 'jordan@example.com', mailingAddress: '123 Main Street', role: 'Caretaker',
      isArchived: false, isPrimaryCaretaker: true,
    });
  });

  await t.test('persists request rejection and supports free-text directory search', async () => {
    sessionRole = 'Administrator';
    transactionHandler = (sql) => {
      if (sql.includes('FROM USER_ACCOUNT_REQUEST')) {
        return [[{ FirstName: 'John', LastName: 'Doe', CreatedOn: new Date('2026-11-29T13:00:00Z') }]];
      }
      return [{ affectedRows: 1 }];
    };
    assert.deepEqual(await request('POST', '/admin/account-requests/reject', {
      firstName: 'John', lastName: 'Doe',
    }, true), { status: 204, body: null });
    assert.ok(transactionQueries.some(({ sql }) => sql.includes("SET Status = 'Rejected'")));

    queryHandler = (sql, params) => {
      if (params.length) assert.match(sql, /Username LIKE \?/);
      return [[{
        Username: 'jdoe42', Role: 'Staff', Email: 'john@example.com', IsArchived: 0,
        FirstName: 'John', LastName: 'Doe', Phone: '4695550102', MailingAddress: null,
        IsPrimaryCaretaker: 0,
      }]];
    };
    const searchResult = await request('GET', '/admin/accounts/search?q=jdoe', undefined, true);
    assert.equal(searchResult.status, 200);
    assert.equal(searchResult.body[0].username, 'jdoe42');
    assert.deepEqual(queries.at(-1).params, ['%jdoe%', '%jdoe%', '%jdoe%', '%jdoe%', '%jdoe%']);

    const queryCount = queries.length;
    const emptySearchResult = await request('GET', '/admin/accounts/search', undefined, true);
    assert.equal(emptySearchResult.status, 400);
    assert.equal(queries.length, queryCount + 1);
    assert.match(queries.at(-1).sql, /FROM USER_SESSION s/);
  });
});
