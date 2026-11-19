# Smart Children backend

The backend is an Express API that connects to the MySQL `smart_children` database. The frontend sends `/api` requests through the Vite development proxy to this API.

## Prerequisites

- Node.js and npm
- MySQL Server and MySQL Workbench 

## Set up the database

1. Start your local MySQL Server and connect to it in MySQL Workbench.
2. Open `database/schema.sql` from the repository root and run the entire script.
3. Refresh the Schemas panel and confirm that `smart_children` was created.


## Configure and run the backend

From the repository root, install the backend dependencies:

```sh
cd backend
npm install
```

Create a `backend/.env` file with the connection details for your local MySQL server:

```dotenv
PORT=5100
DB_HOST=localhost
DB_PORT=3306
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_NAME=smart_children
```

Replace the username and password with your MySQL credentials. Keep this file local; `.env` files are ignored by Git.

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

Login requests pass through the auth route, controller, and service. The service uses
the login credentials and profiles repositories for database access. Logout and
password changes are not implemented yet.

Run the backend tests with `npm test` from the `backend` directory. They mock
database queries and do not require a running MySQL server.
