import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../../db.js';
import { pastVisits, recordAttendance, staffDirectory } from '../../services/AttendanceService.js';

const child = ['Leo', 'Rivera'];
const date = '2026-12-02';
const dropoff = date + 'T09:05:00';
const action = { action: 'in', date, caretaker: { firstName: 'Jordan', lastName: 'Rivera' }, expectedDropoff: null };

test('attendance validates action, names, date and prior visit before database access', () => {
  for (const changes of [{ action: 'other' }, { date: '2026-02-30' }, { caretaker: {} }, { expectedDropoff: 'unexpected' }]) {
    assert.throws(() => recordAttendance(...child, { ...action, ...changes }), { status: 400 });
  }
});

test('concurrent staff use the current locked visit and authorized caretaker', async (t) => {
  let open = [];
  let authorized = true;
  let archived = false;
  let transaction = [];
  let commits = 0;
  let rollbacks = 0;
  let writes = 0;
  t.mock.method(pool, 'getConnection', async () => ({
    beginTransaction: async () => { transaction = []; },
    commit: async () => { commits++; },
    rollback: async () => { rollbacks++; },
    release() {},
    async execute(sql, values) {
      transaction.push(sql);
      if (sql.startsWith('SELECT IsArchived')) return [[{ IsArchived: archived, today: date }]];
      if (sql.includes('FROM CHILD_CARETAKER cc JOIN CARETAKER_PROFILE cp')) {
        assert.match(sql, /cc.IsArchived = FALSE AND cp.IsArchived = FALSE FOR UPDATE/);
        return [authorized ? [{ CaretakerFirstName: 'Jordan' }] : []];
      }
      if (sql.includes('AND PickedUpAt IS NULL') && sql.startsWith('SELECT')) return [open];
      if (sql.includes('AS futurePickup')) return [[]];
      if (sql.startsWith('INSERT INTO ATTENDANCE')) {
        assert.deepEqual(values, ['Leo', 'Rivera', 'Jordan', 'Rivera']);
        open = [{ droppedOffAt: dropoff }];
      } else if (sql.startsWith('UPDATE ATTENDANCE')) {
        assert.deepEqual(values, ['Jordan', 'Rivera', 'Leo', 'Rivera', dropoff.replace('T', ' ')]);
        open = [];
      } else throw Error('Unexpected statement');
      writes++;
      return [{ affectedRows: 1 }];
    },
  }));
  await recordAttendance(...child, action);
  assert.match(transaction[0], /FROM CHILD.*FOR UPDATE/);
  await assert.rejects(recordAttendance(...child, action), { status: 409 });
  const pickup = { ...action, action: 'out', expectedDropoff: dropoff };
  await assert.rejects(recordAttendance(...child, { ...pickup, expectedDropoff: date + 'T07:30:00' }), { status: 409 });
  authorized = false;
  await assert.rejects(recordAttendance(...child, pickup), { status: 403 });
  authorized = true;
  await recordAttendance(...child, pickup);
  await assert.rejects(recordAttendance(...child, pickup), { status: 409 });
  archived = true;
  await assert.rejects(recordAttendance(...child, action), { status: 404 });
  assert.deepEqual({ commits, writes, rollbacks }, { commits: 2, writes: 2, rollbacks: 5 });
});

test('staff roster includes current visits and history includes archived children and overnight visits', async (t) => {
  const visit = {
    ChildFirstName: 'Leo', ChildLastName: 'Rivera', dateOfBirth: '2022-09-01', IsArchived: 0,
    droppedOffAt: '2026-12-01T16:30:00', pickedUpAt: null,
    DropoffCaretakerFirstName: 'Jordan', DropoffCaretakerLastName: 'Rivera',
  };
  t.mock.method(pool, 'execute', async (sql, params) => {
    if (sql.startsWith('SELECT DATE_FORMAT(CURRENT_DATE')) return [[{ today: date }]];
    if (sql.includes('FROM ATTENDANCE a JOIN CHILD')) {
      assert.match(sql, /PickedUpAt >= \? OR a.PickedUpAt IS NULL/);
      if (sql.includes('ORDER BY a.DroppedOffAt DESC')) {
        assert.deepEqual(params, ['2026-12-01', '2026-12-01', 'Leo']);
        return [[{ ...visit, IsArchived: 1 }]];
      }
      return [[visit]];
    }
    if (sql.includes('FROM CHILD ch')) return [[{
      FirstName: 'Leo', LastName: 'Rivera', DateOfBirth: '2022-09-01', IsArchived: 0,
      CaretakerFirstName: 'Jordan', CaretakerLastName: 'Rivera', IsPrimaryCaretaker: 1, Email: 'jordan@example.com',
    }]];
    throw Error('Unexpected statement');
  });
  const roster = await staffDirectory();
  assert.equal(roster.today, date);
  assert.equal(roster.children[0].attendanceRecords[0].pickedUpAt, null);
  assert.equal(roster.children[0].primaryCaretaker.firstName, 'Jordan');
  const history = await pastVisits({ date: '2026-12-01', name: 'Leo' });
  assert.equal(history[0].child.isArchived, true);
  assert.equal(history[0].visit.droppedOffBy.firstName, 'Jordan');
  await assert.rejects(pastVisits({ date }), { status: 400 });
});
