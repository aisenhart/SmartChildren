import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../../db.js';
import { addChildEnrollmentRequest, processChildEnrollmentRequest } from '../../repositories/DBInterfaceChildren.js';

test('enrollment keeps same-name children and their archived records separate', async (t) => {
  const request = { firstName: 'Alex', lastName: 'Lane', dateOfBirth: '2023-05-14',
    primaryCaretaker: { firstName: 'Chris', lastName: 'Lane' } };
  const stored = { ChildFirstName: 'Alex', ChildLastName: 'Lane', DateOfBirth: '2023-05-14',
    PrimaryFirstName: 'Chris', PrimaryLastName: 'Lane', RequestType: 'New', Status: 'Pending' };
  const review = { firstName: 'Alex', lastName: 'Lane', createdOn: '2026-12-02 10:00:00' };
  let child;
  let primary = { Username: 'clane12', ChildAge: 3 };
  let priorFamilies = [];
  let statements = [];
  let rolledBack = false;
  t.mock.method(pool, 'getConnection', async () => ({
    beginTransaction: async () => { statements = []; rolledBack = false; },
    commit: async () => {}, rollback: async () => { rolledBack = true; }, release() {},
    async execute(sql, params) {
      statements.push(sql);
      if (sql.startsWith('SELECT cp.Username, TIMESTAMPDIFF')) {
        assert.match(sql, /FOR UPDATE/);
        return [primary ? [primary] : []];
      }
      if (sql.startsWith('SELECT IsArchived, DateOfBirth = ?')) {
        assert.match(sql, /FOR UPDATE/);
        assert.deepEqual(params, [stored.DateOfBirth, stored.ChildFirstName, stored.ChildLastName]);
        return [child ? [child] : []];
      }
      if (sql.startsWith('SELECT CaretakerFirstName = ?')) {
        assert.match(sql, /IsPrimaryCaretaker = TRUE LIMIT 2 FOR UPDATE/);
        assert.deepEqual(params, [stored.PrimaryFirstName, stored.PrimaryLastName, stored.ChildFirstName, stored.ChildLastName]);
        return [priorFamilies];
      }
      if (sql.startsWith('SELECT CreatedOn FROM CHILD_ENROLLMENT_REQUEST')) return [[]];
      if (sql.startsWith('SELECT DATE_FORMAT(CreatedOn')) return [[{ CreatedOn: review.createdOn }]];
      if (sql.startsWith('SELECT ChildFirstName, ChildLastName, DATE_FORMAT(DateOfBirth')) return [[stored]];
      if (/^(UPDATE|INSERT)/.test(sql)) return [{ affectedRows: 1 }];
      throw Error('Unexpected statement');
    },
  }));
  const submit = () => addChildEnrollmentRequest(request);
  const approve = () => processChildEnrollmentRequest(review, 'Approved');

  await submit();
  for (const unavailable of [null, { Username: 'clane12', ChildAge: 6 }]) {
    primary = unavailable;
    await assert.rejects(approve(), { status: 409 });
    assert.ok(rolledBack);
    assert.equal(statements.some(sql => /^(INSERT|UPDATE|DELETE)/.test(sql)), false);
  }
  primary = { Username: 'clane12', ChildAge: 3 };
  child = { IsArchived: 0, MatchesBirthDate: 1 };
  await assert.rejects(approve(), { status: 409 });
  assert.ok(rolledBack);
  assert.equal(statements.some(sql => /^(INSERT|UPDATE|DELETE)/.test(sql)), false);

  for (const [matchesBirthDate, families] of [[0, [1]], [1, [0]], [1, []], [1, [1, 0]]]) {
    child = { IsArchived: 1, MatchesBirthDate: matchesBirthDate };
    priorFamilies = families.map(MatchesPrimary => ({ MatchesPrimary }));
    for (const action of [submit, approve]) {
      await assert.rejects(action(), { status: 409 });
      assert.ok(rolledBack);
      assert.equal(statements.some(sql => /^(INSERT|UPDATE|DELETE)/.test(sql)), false);
    }
  }

  child = { IsArchived: 1, MatchesBirthDate: 1 };
  priorFamilies = [{ MatchesPrimary: 1 }];
  await submit();
  await approve();
  assert.ok(statements.some(sql => /^UPDATE CHILD SET IsArchived = FALSE/.test(sql)));
  assert.ok(statements.some(sql => sql.startsWith('INSERT INTO CHILD_CARETAKER')));
  assert.equal(statements.some(sql => /UPDATE CHILD SET DateOfBirth|DELETE |ATTENDANCE|BILL|PAYMENT/.test(sql)), false);
});
