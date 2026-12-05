import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../../db.js';
import { approveUserAccountRequest } from '../../repositories/DBInterfaceAccounts.js';
import { addChildCaretakerMapping } from '../../repositories/DBInterfaceChildren.js';

const profile = {
  FirstName: 'Maria', LastName: 'Rivera', Username: null, IsArchived: 0,
  Email: 'Maria@example.com', Phone: '4695550199', MailingAddress: '12 Elm St',
};
const request = {
  ...profile, RequestedRole: 'Caretaker', CreatedOn: '2026-12-01 12:00:00',
  Email: 'maria@example.com', MailingAddress: '12  Elm St',
};
const contact = {
  firstName: 'Maria', lastName: 'Rivera', phone: '4695550199',
  email: 'maria@example.com', mailingAddress: '12 Elm St',
};

function mockDatabase(t, stored, application = request) {
  const writes = [];
  const events = [];
  t.mock.method(pool, 'getConnection', async () => ({
    beginTransaction: async () => events.push('begin'),
    commit: async () => events.push('commit'),
    rollback: async () => events.push('rollback'),
    release: () => events.push('release'),
    async execute(sql, args) {
      if (sql.includes('FROM USER_ACCOUNT_REQUEST')) return [[application]];
      if (sql.startsWith('SELECT ch.FirstName')) return [[{ FirstName: 'Leo' }]];
      if (sql.includes('FROM CARETAKER_PROFILE WHERE FirstName')) {
        assert.match(sql, /FOR UPDATE/);
        assert.deepEqual(args, ['Maria', 'Rivera']);
        return [[stored]];
      }
      if (sql.startsWith('SELECT Username FROM USER_ACCOUNT')) return [[]];
      if (sql.startsWith('SELECT IsArchived FROM CHILD_CARETAKER')) return [[]];
      if (!/^(INSERT|UPDATE)/.test(sql)) throw new Error('Unexpected caretaker lookup');
      writes.push({ sql, args });
      return [{ affectedRows: 1 }];
    },
  }));
  return { writes, events };
}

function approve() {
  return approveUserAccountRequest('Maria', 'Rivera', request.CreatedOn, 'mock-hash');
}

test('approving a matching pickup-only contact attaches the username and keeps the contact and its child links', async (t) => {
  const { writes, events } = mockDatabase(t, profile);
  const account = await approve();
  assert.equal(account.email, profile.Email);
  const contactWrites = writes.filter(({ sql }) => sql.includes('CARETAKER_PROFILE') || sql.includes('CHILD_CARETAKER'));
  assert.equal(contactWrites.length, 1);
  assert.match(contactWrites[0].sql, /UPDATE CARETAKER_PROFILE SET Username = \?\s+WHERE/);
  assert.deepEqual(contactWrites[0].args, [account.username, 'Maria', 'Rivera']);
  assert.deepEqual(events, ['begin', 'commit', 'release']);
});

test('ambiguous, archived and already claimed contacts cannot receive another account', async (t) => {
  for (const changed of [
    { Email: 'different@example.com' }, { Phone: '4695550100' }, { MailingAddress: '13 Elm St' },
    { IsArchived: 1 }, { Username: 'olduser' },
  ]) await t.test(Object.keys(changed)[0], async (subtest) => {
    const { writes, events } = mockDatabase(subtest, { ...profile, ...changed });
    await assert.rejects(approve(), { status: 409 });
    assert.deepEqual(writes, []);
    assert.ok(events.includes('rollback'));
  });
});

test('matching a shared secondary caretaker writes only the requested child link', async (t) => {
  const { writes } = mockDatabase(t, profile);
  const result = await addChildCaretakerMapping('primary123', 'Leo', 'Rivera', contact);
  assert.deepEqual(result, { firstName: 'Maria', lastName: 'Rivera' });
  assert.equal(writes.length, 1);
  assert.match(writes[0].sql, /INSERT INTO CHILD_CARETAKER/);
  assert.deepEqual(writes[0].args, ['Leo', 'Rivera', 'Maria', 'Rivera']);
});

test('same-name contacts from another family cannot be edited or linked, with or without a login', async (t) => {
  for (const username of [null, 'anotheruser']) await t.test(String(username), async (subtest) => {
    const { writes } = mockDatabase(subtest, { ...profile, Username: username });
    await assert.rejects(addChildCaretakerMapping('primary123', 'Leo', 'Rivera', {
      ...contact, email: 'other@example.com',
    }), { status: 409, message: /different contact details/ });
    assert.deepEqual(writes, []);
  });
});
