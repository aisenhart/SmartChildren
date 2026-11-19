# Smart Children backend

The backend is an Express API that connects to the MySQL `smart_children` database. The frontend sends `/api` requests through the Vite development proxy to this API.

## Prerequisites

- Node.js and npm
- MySQL Server and MySQL Workbench 

## Set up the database

1. Start your local MySQL Server and connect to it in MySQL Workbench.
2. Open `database/schema.sql` from the repository root and run the entire script.
3. Refresh the **Schemas** panel and confirm that `smart_children` contains empty tables.

Running `schema.sql` rebuilds the database and removes existing records.

For demo accounts and workbook records, configure the backend connection below, then [load the optional test data](../database/README.md#load-the-optional-test-data).

## Configure and run the backend

From the repository root, install the backend dependencies:

```sh
cd backend
npm install
```

On first setup, copy .env.example to `.env` in the `backend` directory. Set `DB_USER` and `DB_PASSWORD` to your local MySQL credentials. Git ignores `.env`.

Start the API from the `backend` directory:

```sh
npm run dev
```

The API listens on `http://localhost:5100`. You can check the database connection with `http://localhost:5100/api/health`; a successful response includes the number of children in the database.

## Run the frontend

In a second terminal, from the repository root:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Its `/api` proxy forwards API calls to `http://localhost:5100`, so keep the backend running while using the frontend login.

## API

- `POST /api/auth/login` — checks a username and password against the database and returns the account details on success.
- `GET /api/health` — queries the database and returns the child count.
