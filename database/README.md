# Database

## First-time setup

Run [schema.sql](schema.sql) on your local MySQL server to create `smart_children`. From the project root, load the Sheet data into the empty database.

```sh
(cd backend && node scripts/seed.js)
```

## Reset

From the project root, run this to replace all demo records and generate fresh credentials in `backend/seed-credentials.csv`.

```sh
(cd backend && node scripts/seed.js --force)
```
