# Smart Children database

## Create a fresh database

1. Open MySQL Workbench and connect to your local server.
2. Choose **File > Open SQL Script** and open `schema.sql`.
3. Run the whole file.
4. Refresh the **Schemas** panel and confirm that `smart_children` contains 12 empty tables.

The schema creates missing tables and preserves existing rows. Existing installations use the upgrades below to update columns and constraints.

## Upgrade an existing database

Run `scripts/19-UserSessions.sql`, then `scripts/20-ChildEnrollmentRequests.sql` in MySQL Workbench. These scripts also support databases created from the earlier workbook branch. They add session storage, restore the enrollment timestamp column if missing, and backfill birth dates on existing requests. Pending applications in the older schema used placeholder child records. The upgrade archives those placeholders and their caretaker links so staff can review the applications.

The upgrade preserves existing accounts, passwords, attendance, billing and payments. It can be run again after an interruption.

## Load the optional test data

Follow the backend setup instructions in the [backend README](../backend/README.md) to install dependencies and configure the local MySQL connection.

From the repository root, run the seed once against the empty database.

```sh
npm run seed-backend
```

The seed creates logins for the administrator, the 10 staff, and the 23 primary caretakers. The nine other caretakers have profiles for pickup and drop-off. Staff and caretaker email addresses use `firstname.lastname@example.com`. The administrator uses `admin@example.com`.

Staff and caretaker usernames use the first initial, last name, and two random digits. Open `backend/seed-credentials.csv` to see the generated usernames and temporary passwords.

Each bill uses its workbook due date as its identifier. Each payment links to the bill on its workbook row. To check the load, run the following query in Workbench. It should return 33 children, 142 attendance visits, 159 bills, and 126 payments.

```sql
USE smart_children;
SELECT (SELECT COUNT(*) FROM CHILD) AS children,
       (SELECT COUNT(*) FROM ATTENDANCE) AS visits,
       (SELECT COUNT(*) FROM BILL) AS bills,
       (SELECT COUNT(*) FROM PAYMENT) AS payments;
```

## Run the SQL examples

For scripts 01–18, use a separate empty development database and load `demo-data.sql`. The examples refer to the people and dates in that fixture. The workbook seed is independent.

## Reset a development database

To delete all records in the 12 application tables and reload the test data, run this command from the repository root.

```sh
npm run seed-backend:force
```

You can also pass the flag as `npm run seed-backend -- --force`. The reset and reload run in one transaction. After it succeeds, open `backend/seed-credentials.csv` for the new logins.
