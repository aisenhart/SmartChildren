import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { pool } from '../../db.js';
import routes from '../../routes/index.js';

test('caretaker child lookup and request endpoints enforce ownership', async (t) => {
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
  let sessionRole = 'Caretaker';
  let primaryAccess = true;
  const pickup = { firstName: 'Robin', lastName: 'Rivera', email: 'robin@example.com',
    phone: '4695550107', mailingAddress: '15 Oak St, Dallas, TX 75201' };
  const queries = [];
  const transactionQueries = [];
  const childRows = [
    {
      FirstName: 'Leo', LastName: 'Rivera', DateOfBirth: '2022-04-15', IsArchived: 0,
      CaretakerFirstName: 'Jordan', CaretakerLastName: 'Rivera', IsPrimaryCaretaker: 1,
      CaretakerUsername: 'jrivera44', Email: 'jordan@example.com',
      Phone: '4695550102', MailingAddress: '123 Main Street',
    },
    {
      FirstName: 'Leo', LastName: 'Rivera', DateOfBirth: '2022-04-15', IsArchived: 0,
      CaretakerFirstName: 'Casey', CaretakerLastName: 'Patel', IsPrimaryCaretaker: 0,
      CaretakerUsername: null, Email: 'casey@example.com',
      Phone: '4695550103', MailingAddress: '45 Oak Street',
    },
  ];

  t.mock.method(pool, 'execute', async (sql, params = []) => {
    queries.push({ sql, params });
    if (sql.includes('FROM USER_SESSION us')) {
      return [[{
        Username: 'jrivera44', Role: sessionRole, FirstName: 'Jordan', LastName: 'Rivera',
        Email: 'jordan@example.com', Phone: '4695550102', MailingAddress: '123 Main Street',
      }]];
    }
    if (sql.includes('FROM CARETAKER_PROFILE c') && sql.includes('JOIN USER_ACCOUNT a')) {
      assert.equal(params[0], 'jrivera44');
      return [[{
        FirstName: 'Jordan', LastName: 'Rivera', Email: 'jordan@example.com',
        Phone: '4695550102', MailingAddress: '123 Main Street',
      }]];
    }
    if (sql.includes('SELECT 1 AS HasAccess')) return [[primaryAccess ? { HasAccess: 1 } : undefined].filter(Boolean)];
    if (sql.includes('FROM ATTENDANCE a JOIN CHILD ch')) {
      assert.deepEqual(params, ['Leo', 'Rivera', 'jrivera44']);
      return [[{ droppedOffAt: '2026-10-14T08:00:00', pickedUpAt: null,
        DropoffCaretakerFirstName: 'Jordan', DropoffCaretakerLastName: 'Rivera' }]];
    }
    if (sql.includes('FROM CHILD ch')) {
      if (sql.includes('ch.FirstName = ? AND ch.LastName = ?')) return [[...childRows]];
      assert.match(sql, /IsPrimaryCaretaker = TRUE/);
      assert.match(sql, /primary_link\.IsArchived = FALSE/);
      assert.deepEqual(params, ['Jordan', 'Rivera', '%Leo%', '%Rivera%']);
      return [[...childRows]];
    }
    if (sql.includes('FROM CHILD_ENROLLMENT_REQUEST r')) {
      assert.doesNotMatch(sql, /AdditionalCaretakers/);
      return [[{
        ChildFirstName: 'Milo', ChildLastName: 'Jordan',
        DateOfBirth: '2023-02-01', PrimaryFirstName: 'Jordan', PrimaryLastName: 'Rivera',
        RequestType: 'New', Status: 'Pending', CreatedOn: '2026-11-29 12:00:00',
        Email: 'jordan@example.com', Phone: '4695550102', MailingAddress: '123 Main Street',
      }]];
    }
    throw new Error(`Unexpected SQL: ${sql}`);
  });

  t.mock.method(pool, 'getConnection', async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    execute: async (sql, params = []) => {
      transactionQueries.push({ sql, params });
      if (sql.startsWith('SELECT ch.FirstName')) return [[primaryAccess ? { FirstName: 'Leo' } : undefined].filter(Boolean)];
      if (sql.startsWith('SELECT 1 AS Found FROM CHILD')) return [[{ Found: 1 }]];
      if (sql.startsWith('SELECT Username, FirstName, LastName, IsArchived')) {
        return [[]];
      }
      if (sql.startsWith('SELECT IsArchived FROM CHILD_CARETAKER')) return [[]];
      if (sql.startsWith('SELECT cc.CaretakerFirstName')) {
        return [[{ CaretakerFirstName: 'Casey', CaretakerLastName: 'Patel' }]];
      }
      if (sql.startsWith('SELECT cp.Username')) return [[{ Username: 'jrivera44' }]];
      if (sql.startsWith('SELECT IsArchived, DateOfBirth = ?')) return [[]];
      if (sql.includes('SELECT CreatedOn FROM CHILD_ENROLLMENT_REQUEST') && sql.includes("RequestType = 'New'")) {
        return [[]];
      }
      if (sql.includes('SELECT CreatedOn FROM CHILD_ENROLLMENT_REQUEST') && sql.includes("RequestType = 'Remove'")) {
        return [[]];
      }
      if (sql.startsWith('SELECT ch.DateOfBirth')) {
        return [[{
          DateOfBirth: '2022-04-15', PrimaryFirstName: 'Jordan', PrimaryLastName: 'Rivera',
        }]];
      }
      if (sql.startsWith('INSERT INTO CHILD_ENROLLMENT_REQUEST')) {
        assert.doesNotMatch(sql, /AdditionalCaretakers/);
        return [{ affectedRows: 1 }];
      }
      if (sql.includes("SELECT DATE_FORMAT(CreatedOn") && sql.includes("RequestType = 'New'")) {
        return [[{ CreatedOn: '2026-11-29 12:00:00' }]];
      }
      if (sql.includes("SELECT DATE_FORMAT(CreatedOn") && sql.includes("RequestType = 'Remove'")) {
        return [[{ CreatedOn: '2026-11-29 12:00:00' }]];
      }
      if (sql.startsWith('SELECT ChildFirstName, ChildLastName, DATE_FORMAT(DateOfBirth')) {
        return [[{
          ChildFirstName: 'Milo', ChildLastName: 'Jordan', DateOfBirth: '2023-02-01',
          PrimaryFirstName: 'Jordan', PrimaryLastName: 'Rivera',
          RequestType: 'New', Status: 'Pending',
        }]];
      }
      if (sql.startsWith('SELECT FirstName FROM CHILD')) return [[]];
      return [{ affectedRows: 1 }];
    },
  }));

  async function request(method, path, body, role = sessionRole) {
    sessionRole = role;
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Cookie: `smart_children_verified_session=${sessionToken}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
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

  await t.test('lists only children where the actor is the active primary caretaker', async () => {
    const result = await request('GET', '/caretaker/children?firstName=Leo&lastName=Rivera');
    assert.equal(result.status, 200);
    assert.equal(result.body.length, 1);
    assert.equal(result.body[0].primaryCaretakerId, 'jrivera44');
    assert.equal(result.body[0].additionalCaretakers[0].firstName, 'Casey');
  });

  await t.test('returns a profile only for its primary caretaker', async () => {
    primaryAccess = false;
    assert.deepEqual(await request('GET', '/caretaker/children/Leo/Rivera'), {
      status: 403,
      body: { error: 'Only the primary caretaker can view this child' },
    });
    primaryAccess = true;
    const profile = await request('GET', '/caretaker/children/Leo/Rivera');
    assert.equal(profile.status, 200);
    assert.equal(profile.body.firstName, 'Leo');
    assert.equal(profile.body.additionalCaretakers[0].email, 'casey@example.com');
    assert.equal(profile.body.attendanceRecords[0].droppedOffBy.firstName, 'Jordan');
  });

  await t.test('adds a secondary caretaker without requiring a user account', async () => {
    const added = await request('POST', '/caretaker/children/Leo/Rivera/caretakers', {
      caretaker: {
        firstName: 'Taylor', lastName: 'Casey', email: 'taylor@example.com',
        phone: '469-555-0104', mailingAddress: '123 Oak Street, Dallas, TX 75201',
      },
    });
    assert.equal(added.status, 201);
    assert.deepEqual(added.body, { firstName: 'Taylor', lastName: 'Casey' });
    const insertProfile = transactionQueries.find(({ sql }) => sql.startsWith('INSERT INTO CARETAKER_PROFILE'));
    assert.match(insertProfile.sql, /Username, Phone, MailingAddress, Email/);
    assert.deepEqual(insertProfile.params, [
      'Taylor', 'Casey', '4695550104', '123 Oak Street, Dallas, TX 75201', 'taylor@example.com',
    ]);
    const insertLink = transactionQueries.find(({ sql }) => sql.startsWith('INSERT INTO CHILD_CARETAKER'));
    assert.match(insertLink.sql, /IsPrimaryCaretaker, IsArchived, ArchivedOn/);
    assert.match(insertLink.sql, /ON DUPLICATE KEY UPDATE/);
    assert.deepEqual(insertLink.params, ['Leo', 'Rivera', 'Taylor', 'Casey']);
  });

  await t.test('validates secondary caretaker contact details', async () => {
    const insertsBefore = transactionQueries.filter(({ sql }) => sql.startsWith('INSERT INTO CARETAKER_PROFILE')).length;
    const result = await request('POST', '/caretaker/children/Leo/Rivera/caretakers', {
      caretaker: { firstName: 'Taylor', lastName: 'Casey', email: 'not-an-email', phone: '123', mailingAddress: '' },
    });
    assert.equal(result.status, 400);
    assert.equal(transactionQueries.filter(({ sql }) => sql.startsWith('INSERT INTO CARETAKER_PROFILE')).length, insertsBefore);
  });

  await t.test('only the primary caretaker can add or remove a secondary caretaker', async () => {
    primaryAccess = false;
    assert.deepEqual(await request('POST', '/caretaker/children/Leo/Rivera/caretakers', {
      caretaker: {
        firstName: 'Taylor', lastName: 'Casey', email: 'taylor@example.com',
        phone: '469-555-0104', mailingAddress: '123 Oak Street, Dallas, TX 75201',
      },
    }), {
      status: 403,
      body: { error: 'Only the primary caretaker can manage secondary caretakers' },
    });
    primaryAccess = true;
    assert.deepEqual(await request('DELETE', '/caretaker/children/Leo/Rivera/caretakers/Casey/Patel'), {
      status: 204,
      body: null,
    });
    assert.ok(transactionQueries.some(({ sql }) =>
      sql.startsWith('UPDATE CHILD_CARETAKER SET IsArchived = TRUE, ArchivedOn = NOW()')
      && sql.includes('IsPrimaryCaretaker = FALSE')));
  });

  await t.test('persists primary-caretaker-only enrollments without creating children', async () => {
    const result = await request('POST', '/caretaker/children/enrollment-requests', {
      firstName: 'Milo',
      lastName: 'Jordan',
      dateOfBirth: '2023-02-01',
    });
    const requestId = JSON.stringify(['Milo', 'Jordan', '2026-11-29 12:00:00']);
    assert.deepEqual(result, { status: 201, body: { requestId } });
    const insertRequest = transactionQueries.find(({ sql }) => sql.startsWith('INSERT INTO CHILD_ENROLLMENT_REQUEST'));
    assert.match(insertRequest.sql, /'New'/);
    assert.doesNotMatch(insertRequest.sql, /AdditionalCaretakers/);
    assert.deepEqual(insertRequest.params, ['Milo', 'Jordan', '2023-02-01', 'Jordan', 'Rivera']);
    assert.equal(transactionQueries.some(({ sql }) => sql.startsWith('INSERT INTO CHILD ')), false);
    assert.equal(transactionQueries.some(({ sql }) => sql.startsWith('INSERT INTO CHILD_ENROLLMENT_REQUEST_CARETAKER')), false);
  });

  await t.test('requires secondary caretakers to be added after enrollment approval', async () => {
    const result = await request('POST', '/caretaker/children/enrollment-requests', {
      firstName: 'Nina',
      lastName: 'Jordan',
      dateOfBirth: '2023-02-01', additionalCaretakers: [pickup],
    });
    assert.deepEqual(result, {
      status: 400,
      body: { error: 'Secondary caretakers can be added after the child enrollment is approved' },
    });
  });

  await t.test('creates a pending removal request without archiving the child', async () => {
    const result = await request('POST', '/caretaker/children/Leo/Rivera/removal-requests', {
    });
    assert.deepEqual(result, {
      status: 201,
      body: { requestId: JSON.stringify(['Leo', 'Rivera', '2026-11-29 12:00:00']) },
    });
    const insertRequest = transactionQueries.findLast(({ sql }) => sql.startsWith('INSERT INTO CHILD_ENROLLMENT_REQUEST'));
    assert.match(insertRequest.sql, /'Remove'/);
    assert.equal(transactionQueries.some(({ sql }) => sql.startsWith('UPDATE CHILD SET IsArchived')), false);
  });

  await t.test('provides staff a queue and applies approval transactionally', async () => {
    const queue = await request('GET', '/staff/child-requests', undefined, 'Staff');
    assert.equal(queue.status, 200);
    const requestId = JSON.stringify(['Milo', 'Jordan', '2026-11-29 12:00:00']);
    assert.equal(queue.body[0].requestId, requestId);
    assert.equal(queue.body[0].primaryCaretaker.email, 'jordan@example.com');
    assert.equal(queue.body[0].requestCreatedBy.email, 'jordan@example.com');
    assert.deepEqual(queue.body[0].additionalCaretakers, []);

    const approved = await request('PATCH', `/staff/child-requests/${encodeURIComponent(requestId)}`, { status: 'Approved' }, 'Staff');
    assert.deepEqual(approved, { status: 200, body: { requestId, status: 'Approved' } });
    assert.ok(transactionQueries.some(({ sql }) => sql.startsWith('INSERT INTO CHILD ')));
    const enrolledChildLinks = transactionQueries.filter(({ sql, params }) =>
      sql.startsWith('INSERT INTO CHILD_CARETAKER') && params[0] === 'Milo' && params[1] === 'Jordan');
    assert.equal(enrolledChildLinks.length, 1);
    assert.deepEqual(enrolledChildLinks[0].params.slice(2, 4), ['Jordan', 'Rivera']);
    assert.ok(transactionQueries.some(({ sql, params }) =>
      sql.startsWith('UPDATE CHILD_ENROLLMENT_REQUEST SET Status') && params[0] === 'Approved'));
  });
});
