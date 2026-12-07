import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { pool } from '../../db.js';
import routes from '../../routes/index.js';
import { demoEmail } from '../../services/demoEmail.js';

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
  const sessionCookie = `smart_children_verified_session=${sessionToken}`;
  let sessionRole;
  let queryHandler;
  let transactionHandler;
  const queries = [];
  const transactionQueries = [];
  const credentialsEmail = t.mock.method(demoEmail, 'sendAccountCredentials', async () => {});
  const verificationEmail = t.mock.method(demoEmail, 'sendVerificationCode', async () => {});
  const consoleLog = t.mock.method(console, 'log', () => {});
  const transactionEnd = [];

  t.mock.method(pool, 'execute', async (sql, params = []) => {
    queries.push({ sql, params });
    if (sql.includes('FROM USER_SESSION us')) {
      return [[sessionRole ? { Username: 'signed-in-account', Role: sessionRole } : undefined].filter(Boolean)];
    }
    if (queryHandler) return queryHandler(sql, params);
    throw new Error(`Unexpected SQL: ${sql}`);
  });

  t.mock.method(pool, 'getConnection', async () => ({
    beginTransaction: async () => {},
    commit: async () => { transactionEnd.push('commit'); },
    rollback: async () => { transactionEnd.push('rollback'); },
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
    queryHandler = (sql, params) => {
      assert.match(sql, /FROM USER_ACCOUNT_REQUEST/);
      assert.deepEqual(params, ['New']);
      return [[{
        FirstName: 'Mary', LastName: 'Pepper', Phone: '4695550102',
        MailingAddress: '123 Main Street, Dallas, TX 75201', Email: 'mary@example.com',
        RequestType: 'New', RequestedRole: 'Caretaker', CreatedOn: new Date('2026-11-29T12:00:00Z'), RequestTimestamp: '2026-11-29 12:00:00', Status: 'Pending',
      }]];
    };
    const result = await request('GET', '/admin/account-requests', undefined, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body[0], {
      requestId: encodeURIComponent(JSON.stringify(['Mary', 'Pepper', '2026-11-29 12:00:00'])), createdOn: '2026-11-29 12:00:00',
      firstName: 'Mary', lastName: 'Pepper', phone: '4695550102',
      mailingAddress: '123 Main Street, Dallas, TX 75201', email: 'mary@example.com',
      requestedRole: 'Caretaker', requestDate: '2026-11-29T12:00:00.000Z', type: 'New', status: 'Pending',
    });
  });

  await t.test('lists both pending account types together and requires a specific type for decisions', async () => {
    sessionRole = 'Administrator';
    const times = ['2026-11-29 12:00:00', '2026-11-29 13:00:00'];
    queryHandler = (sql, params) => {
      assert.match(sql, /WHERE Status = 'Pending' AND RequestType IN \('New', 'Remove'\)/);
      assert.match(sql, /ORDER BY CreatedOn ASC, FirstName ASC, LastName ASC/);
      assert.deepEqual(params, []);
      return [['New', 'Remove'].map((type, i) => ({
        FirstName: 'Mary', LastName: 'Pepper', RequestType: type, RequestTimestamp: times[i], Status: 'Pending',
      }))];
    };
    const path = '/admin/account-requests';
    const result = await request('GET', path + '?type=All', undefined, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.map(row => row.type), ['New', 'Remove']);
    assert.notEqual(result.body[0].requestId, result.body[1].requestId);
    assert.equal((await request('GET', path + '?type=unknown', undefined, true)).status, 400);
    const body = { firstName: 'Mary', lastName: 'Pepper', createdOn: times[0], type: 'All' };
    for (const action of ['approve', 'reject']) {
      assert.equal((await request('POST', path + '/' + action, body, true)).status, 400);
    }
  });

  await t.test('approval rolls back if delivery fails and the emailed credentials work on retry', async () => {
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
      if (sql.includes('FROM CARETAKER_PROFILE') && sql.includes('FOR UPDATE')) return [[]];
      if (sql.startsWith('INSERT INTO USER_LOGIN')) storedPasswordHash = params[1];
      return [{ affectedRows: 1 }];
    };

    const approve = () => request('POST', '/admin/account-requests/approve', { firstName: 'Mary', lastName: 'Pepper' }, true);
    credentialsEmail.mock.mockImplementationOnce(async () => { throw Object.assign(new Error('Inbox unavailable'), { status: 503 }); });
    assert.equal((await approve()).status, 503);
    assert.equal(transactionEnd.at(-1), 'rollback');
    const result = await approve();
    assert.equal(transactionEnd.at(-1), 'commit');
    assert.equal(result.status, 200);
    assert.match(result.body.username, /^mpepper\d{2}$/);
    assert.equal(result.body.temporaryPassword, undefined);
    assert.equal(credentialsEmail.mock.callCount(), 2);
    const [recipient, username, password] = credentialsEmail.mock.calls.at(-1).arguments;
    assert.equal(recipient, 'mary@example.com');
    assert.equal(username, result.body.username);
    assert.ok(!JSON.stringify(result.body).includes(password));
    assert.ok(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])[A-Za-z0-9]+$/.test(password), 'Expected a letters-and-digits temporary password');
    assert.ok(storedPasswordHash.startsWith('$2'));
    assert.ok(transactionQueries.some(({ sql }) => sql.includes("MustChangePassword) VALUES (?, ?, TRUE)")));
    assert.ok(transactionQueries.some(({ sql }) => sql.includes("SET Status = 'Approved'")));
    queryHandler = (sql, params) => {
      assert.match(sql, /JOIN USER_LOGIN/);
      assert.deepEqual(params, [result.body.username]);
      return [[{ Username: result.body.username, PasswordHash: storedPasswordHash, Email: result.body.email, MustChangePassword: true }]];
    };
    assert.deepEqual(await request('POST', '/auth/login', { username: result.body.username, password }), {
      status: 202, body: { verificationRequired: true },
    });
    assert.equal(verificationEmail.mock.calls.at(-1).arguments[0], recipient);
    assert.equal(consoleLog.mock.callCount(), 0);
  });

  await t.test('reviews either same-name submission using its exact stored timestamp', async () => {
    sessionRole = 'Administrator';
    const submissions = ['2026-11-29 12:00:00', '2026-11-29 12:00:01'];
    const contact = { FirstName: 'Mary', LastName: 'Pepper', Phone: '4695550102', RequestedRole: 'Staff' };
    const pending = new Map(submissions.map((time, index) => [
      time, { ...contact, CreatedOn: time, Email: `mary${index}@example.com` },
    ]));
    transactionHandler = (sql, params) => {
      if (sql.includes('FROM USER_ACCOUNT_REQUEST')) {
        assert.match(sql, /FOR UPDATE/);
        assert.equal(params[2], 'New');
        if (params.length === 3) return [[...pending.values()]];
        assert.match(sql, /AND CreatedOn = \?/);
        assert.deepEqual(params.slice(0, 2), ['Mary', 'Pepper']);
        return [[pending.get(params[3])].filter(Boolean)];
      }
      if (sql.startsWith('SELECT Username FROM USER_ACCOUNT')) return [[]];
      if (sql.includes('UPDATE USER_ACCOUNT_REQUEST')) {
        assert.match(sql, /CreatedOn = \?/);
        assert.ok(pending.delete(params.at(-1)));
      }
      return [{ affectedRows: 1 }];
    };
    const identity = { firstName: 'Mary', lastName: 'Pepper' };
    const approve = '/admin/account-requests/approve';
    const reject = '/admin/account-requests/reject';
    assert.equal((await request('POST', reject, identity, true)).status, 409);
    assert.equal((await request('POST', approve, { ...identity, createdOn: '2026-02-31 10:00:00' }, true)).status, 400);
    const result = await request('POST', approve, { ...identity, createdOn: submissions[1] }, true);
    assert.equal(result.status, 200);
    assert.equal(result.body.email, 'mary1@example.com');
    assert.equal((await request('POST', reject, { ...identity, createdOn: submissions[1] }, true)).status, 404);
    assert.equal((await request('POST', reject, { ...identity, createdOn: submissions[0] }, true)).status, 204);
    assert.equal(pending.size, 0);
  });

  await t.test('archives a reviewed non-admin user and revokes their sessions', async () => {
    sessionRole = 'Administrator';
    transactionHandler = (sql) => {
      if (sql.includes('FROM USER_ACCOUNT_REQUEST')) return [[{
        FirstName: 'Avery', LastName: 'Morgan', CreatedOn: '2026-11-29 14:01:00', Username: 'amorgan23',
      }]];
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

  await t.test('members queue their own removal and staff-only operations exclude administrators', async () => {
    sessionRole = 'Staff';
    let submitted = false;
    transactionHandler = (sql, params) => {
      if (sql.includes('FROM USER_ACCOUNT a')) {
        assert.deepEqual(params, ['signed-in-account']);
        return [[{ Username: 'signed-in-account', Role: 'Staff', IsArchived: 0, FirstName: 'Same', LastName: 'Name',
          Email: 'staff@example.com', Phone: '2065550100', MailingAddress: null }]];
      }
      if (sql.includes('FROM USER_ACCOUNT_REQUEST')) return [submitted ? [{ CreatedOn: '2026-11-29 14:01:00' }] : []];
      assert.match(sql, /INSERT INTO USER_ACCOUNT_REQUEST/);
      assert.equal(params.at(-1), 'signed-in-account');
      submitted = true;
      return [{ affectedRows: 1 }];
    };
    assert.equal((await request('POST', '/account-removal-requests', { username: 'someone-else' }, true)).status, 204);
    assert.ok(submitted);
    assert.equal((await request('POST', '/account-removal-requests', {}, true)).status, 204);
    sessionRole = 'Administrator';
    assert.equal((await request('GET', '/staff/child-requests', undefined, true)).status, 403);
  });

  await t.test('separate removal queue blocks primary account archival and allows a rejection', async () => {
    sessionRole = 'Administrator';
    const createdOn = '2026-11-29 14:02:00';
    const snapshot = { FirstName: 'Some', LastName: 'Parent', Username: 'parent42', CreatedOn: createdOn };
    queryHandler = (sql, params) => {
      assert.match(sql, /RequestType = \?/);
      assert.deepEqual(params, ['Remove']);
      return [[]];
    };
    assert.equal((await request('GET', '/admin/account-requests?type=Remove', undefined, true)).status, 200);
    let rejected = false;
    transactionHandler = (sql, params) => {
      if (sql.includes('FROM USER_ACCOUNT_REQUEST')) {
        assert.deepEqual(params, ['Some', 'Parent', 'Remove', createdOn]);
        return [[snapshot]];
      }
      if (sql.includes('SELECT Role, IsArchived')) return [[{ Role: 'Caretaker', IsArchived: false }]];
      if (sql.includes('COUNT(*) AS Count')) return [[{ Count: 1 }]];
      assert.match(sql, /SET Status = 'Rejected'/);
      rejected = true;
      return [{ affectedRows: 1 }];
    };
    const body = { type: 'Remove', firstName: 'Some', lastName: 'Parent', createdOn };
    assert.equal((await request('POST', '/admin/account-requests/approve', body, true)).status, 409);
    assert.equal((await request('POST', '/admin/account-requests/reject', body, true)).status, 204);
    assert.ok(rejected);
  });

  await t.test('supports administrator email and preserves omitted caretaker contact fields', async () => {
    sessionRole = 'Administrator';
    let role = 'Administrator';
    let mirrored = false;
    transactionHandler = (sql, params) => {
      if (sql.includes('SELECT Role, IsArchived')) return [[{ Role: role, IsArchived: false, Email: 'old@example.com' }]];
      if (sql.includes('UPDATE CARETAKER_PROFILE')) {
        assert.deepEqual(params, [null, null, 'updated@example.com', 'parent']);
        assert.match(sql, /MailingAddress = COALESCE/);
        mirrored = true;
      } else {
        assert.match(sql, /UPDATE USER_ACCOUNT SET Email/);
      }
      return [{ affectedRows: 1 }];
    };
    const change = { email: 'updated@example.com' };
    assert.equal((await request('PATCH', '/admin/accounts/admin/profile', change, true)).status, 204);
    role = 'Caretaker';
    assert.equal((await request('PATCH', '/admin/accounts/parent/profile', change, true)).status, 204);
    assert.ok(mirrored);
  });

  await t.test('loads the initial account list from its dedicated endpoint', async () => {
    sessionRole = 'Administrator';
    queryHandler = (sql, params) => {
      assert.match(sql, /UNION ALL/);
      assert.doesNotMatch(sql, /\) AS users\s+WHERE/);
      assert.match(sql, /FROM USER_ACCOUNT a WHERE a.Role = 'Administrator'/);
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

    queryHandler = (sql) => {
      assert.match(sql, /LOCATE\(\?, Username\)/);
      assert.match(sql, /LOCATE\(\?, CONCAT_WS\(' ', FirstName, LastName\)\)/);
      return [[{
        Username: 'jdoe42', Role: 'Staff', Email: 'john@example.com', IsArchived: 0,
        FirstName: 'John', LastName: 'Doe', Phone: '4695550102', MailingAddress: null,
        IsPrimaryCaretaker: 0,
      }]];
    };
    const searchResult = await request('GET', '/admin/accounts/search?q=jdoe', undefined, true);
    assert.equal(searchResult.status, 200);
    assert.equal(searchResult.body[0].username, 'jdoe42');
    assert.deepEqual(queries.at(-1).params, ['jdoe', 'jdoe', 'jdoe', null]);
    for (const [query, fullName, phone] of [
      ['jdoe42', 'jdoe42', null],
      ['John  Doe', 'John Doe', null],
      ['(469) 555-0102', '(469) 555-0102', '4695550102'],
    ]) {
      const result = await request('GET', `/admin/accounts/search?q=${encodeURIComponent(query)}`, undefined, true);
      assert.equal(result.status, 200);
      assert.deepEqual(queries.at(-1).params, [query, fullName, query, phone]);
    }

    const queryCount = queries.length;
    const emptySearchResult = await request('GET', '/admin/accounts/search', undefined, true);
    assert.equal(emptySearchResult.status, 400);
    assert.equal(queries.length, queryCount + 1);
    assert.match(queries.at(-1).sql, /FROM USER_SESSION us/);
  });
});
