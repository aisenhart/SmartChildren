import { randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { generateTemporaryPassword } from '../services/AccountService.js';
import { generateUserCredentials } from '../../src/helpers/generateCredentials.js';
import { pool } from '../db.js';

const credentialsFile = new URL('../seed-credentials.csv', import.meta.url);
const seedDataFile = new URL('../../database/seed-data.json', import.meta.url);

// Delete dependent records before the rows they reference.
const tables = [
  'PAYMENT', 'BILL', 'ATTENDANCE', 'CHILD_ENROLLMENT_REQUEST', 'CHILD_CARETAKER',
  'CHILD', 'USER_ACCOUNT_REQUEST', 'STAFF_PROFILE', 'CARETAKER_PROFILE', 'USER_SESSION', 'USER_LOGIN', 'USER_ACCOUNT',
];

function personKey(firstName, lastName) {
  return JSON.stringify([firstName, lastName]);
}

function personEmail(firstName, lastName) {
  return `${firstName.trim()}.${lastName.trim()}@example.com`.toLowerCase();
}

function writeCredentials(file, accounts) {
  const header = 'First Name,Last Name,Role,Username,Temporary Password';
  const lines = accounts.map(({ firstName, lastName, role, username, temporaryPassword }) =>
    [firstName, lastName, role, username, temporaryPassword]
      .map((value) => `"${value.replaceAll('"', '""')}"`).join(','));
  writeFileSync(file, `${[header, ...lines].join('\r\n')}\r\n`);
  fsyncSync(file);
}

async function insert(connection, target, rows) {
  if (rows.length === 0) return;
  const placeholders = rows[0].map(() => '?').join(', ');
  const values = rows.map(() => `(${placeholders})`).join(', ');
  await connection.execute(`INSERT INTO ${target} VALUES ${values}`, rows.flat());
}

async function seed(force) {
  if (!process.env.DB_NAME) throw new Error('Set DB_NAME in backend/.env before seeding.');

  const { staff, caretakers, children, links, visits, billing } = JSON.parse(readFileSync(seedDataFile, 'utf8'));
  const pendingName = `seed-credentials.csv.${randomUUID()}.tmp`;
  const pendingFile = new URL(pendingName, credentialsFile);
  const file = openSync(pendingFile, 'wx', 0o600);
  let connection;
  let commitAttempted = false;

  try {
    connection = await pool.getConnection();
    // The CLI closes the pool after publishing the CSV, releasing this session lock.
    const [[{ acquired }]] = await connection.query("SELECT GET_LOCK('smart_children_seed', 0) AS acquired");
    if (!acquired) throw new Error('Another seed is running. Try again after it finishes.');
    await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await connection.beginTransaction();

    const [adjustmentTable] = await connection.query(
      "SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'PAYMENT_ADJUSTMENT'");
    const seedTables = adjustmentTable.length ? ['PAYMENT_ADJUSTMENT', ...tables] : tables;
    for (const table of seedTables) {
      if (force) {
        await connection.query(`DELETE FROM ${table}`);
        continue;
      }
      const [rows] = await connection.query(`SELECT 1 FROM ${table} LIMIT 1 FOR UPDATE`);
      if (rows.length > 0) throw new Error(`The database contains records in ${table}. To replace all data, run node scripts/seed.js --force from the backend directory.`);
    }

    const accounts = [{ firstName: '', lastName: '', role: 'Administrator', username: 'admin', email: 'admin@example.com' }];
    function addAccount(firstName, lastName, role) {
      const { username } = generateUserCredentials(firstName, lastName, accounts);
      accounts.push({ firstName, lastName, role, username, email: personEmail(firstName, lastName) });
      return username;
    }

    const primaryCaretakers = new Set(links.filter((row) => row[4]).map(([, , first, last]) => personKey(first, last)));
    const staffProfiles = staff.map(([first, last, phone]) => [first, last, addAccount(first, last, 'Staff'), phone]);
    const caretakerProfiles = caretakers.map(([first, last, phone, address]) => {
      const username = primaryCaretakers.has(personKey(first, last)) ? addAccount(first, last, 'Caretaker') : null;
      return [first, last, username, phone, address, personEmail(first, last)];
    });
    const logins = await Promise.all(accounts.map(async (account) => {
      const { temporaryPassword, passwordHash } = await generateTemporaryPassword();
      account.temporaryPassword = temporaryPassword;
      return [account.username, passwordHash, true];
    }));

    const primaryByChild = new Map(children.map(([first, last, , primaryFirst, primaryLast]) =>
      [personKey(first, last), [primaryFirst, primaryLast]]));
    const bills = billing.map(([first, last, dueOn, amountDue]) =>
      [first, last, ...primaryByChild.get(personKey(first, last)), `${dueOn} 00:00:00`, dueOn, amountDue]);
    const payments = billing.filter((row) => row[4] !== null).map(([first, last, dueOn, , paidOn, amountPaid]) =>
      [first, last, `${dueOn} 00:00:00`, `${paidOn} 00:00:00`, amountPaid]);

    await insert(connection, 'USER_ACCOUNT (Username, Email, Role)',
      accounts.map(({ username, email, role }) => [username, email, role]));
    await insert(connection, 'USER_LOGIN (Username, PasswordHash, MustChangePassword)', logins);
    await insert(connection, 'STAFF_PROFILE (FirstName, LastName, Username, Phone)', staffProfiles);
    await insert(connection, 'CARETAKER_PROFILE (FirstName, LastName, Username, Phone, MailingAddress, Email)', caretakerProfiles);
    await insert(connection, 'CHILD (FirstName, LastName, DateOfBirth)', children.map((row) => row.slice(0, 3)));
    await insert(connection, `CHILD_CARETAKER
      (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName, IsPrimaryCaretaker)`, links);
    await insert(connection, `ATTENDANCE
      (ChildFirstName, ChildLastName, DroppedOffAt, DropoffCaretakerFirstName, DropoffCaretakerLastName,
       PickedUpAt, PickupCaretakerFirstName, PickupCaretakerLastName)`, visits);
    await insert(connection, `BILL
      (ChildFirstName, ChildLastName, PrimaryFirstName, PrimaryLastName, BillDate, DueOn, AmountDue)`, bills);
    await insert(connection, 'PAYMENT (ChildFirstName, ChildLastName, BillDate, PaidOn, AmountPaid)', payments);

    writeCredentials(file, accounts);
    commitAttempted = true;
    await connection.commit();
  } catch (error) {
    if (commitAttempted) {
      connection.destroy();
      throw new Error(`The database did not confirm the commit. Generated credentials are in backend/${pendingName}. Check the database before retrying.`, { cause: error });
    }
    await connection?.rollback().catch(() => connection.destroy());
    throw error;
  } finally {
    closeSync(file);
    if (!commitAttempted) unlinkSync(pendingFile);
  }

  try {
    renameSync(pendingFile, credentialsFile);
  } catch (error) {
    throw new Error(`Database seeded, but the credentials CSV could not be replaced. Open backend/${pendingName} for the new logins.`, { cause: error });
  }
  console.log('Seeded the database. Open backend/seed-credentials.csv for the demo logins.');
}

try {
  const { values } = parseArgs({ options: { force: { type: 'boolean', default: false } } });
  await seed(values.force);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
