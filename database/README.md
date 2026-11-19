# Smart Children database

## Initialize the database

1. Open MySQL Workbench and connect to your local server.
2. Choose **File > Open SQL Script** and open `schema.sql`.
3. Run the whole file.
4. Refresh the **Schemas** panel and confirm that `smart_children` contains 11 empty tables.

## Load the optional test data

Follow the backend setup instructions in the [backend README](../backend/README.md) to install dependencies and configure local MySQL connection.

From the repository root, run the seed once against the empty database.

```sh
npm run seed-backend
```

The seed creates logins for the administrator, the 10 staff, and the 23 primary caretakers. The nine other caretakers have profiles for pickup and drop-off. All accounts and caretaker profiles use `firstname.lastname@example.com`.

Staff and caretaker usernames use the first initial, last name, and two random digits. Open `backend/seed-credentials.csv` to see the generated usernames and temporary passwords.

Each bill uses its workbook due date as its identifier. Each payment links to the bill on its workbook row. To check the load, run the following query in Workbench. It should return 33 children, 142 attendance visits, 159 bills, and 126 payments.

```sql
USE smart_children;
SELECT (SELECT COUNT(*) FROM CHILD) AS children,
       (SELECT COUNT(*) FROM ATTENDANCE) AS visits,
       (SELECT COUNT(*) FROM BILL) AS bills,
       (SELECT COUNT(*) FROM PAYMENT) AS payments;
```

## Start over

To delete all records in the 11 application tables and reload the test data, run this command from the repository root.

```sh
npm run seed-backend:force
```

You can also pass the flag as `npm run seed-backend -- --force`. The reset and reload run in one transaction. After it succeeds, open `backend/seed-credentials.csv` for the new logins.
