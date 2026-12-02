# Smart Children backend

The backend is an Express API that connects to the MySQL `smart_children` database. The frontend sends `/api` requests through the Vite development proxy to this API.

## Prerequisites

- Node.js and npm
- MySQL Server and MySQL Workbench 

## Set up the database

1. Start your local MySQL Server and connect to it in MySQL Workbench.
2. Open `database/schema.sql` from the repository root and run the entire script.
3. Refresh the **Schemas** panel and confirm that `smart_children` contains empty tables.

For an existing installation, follow the [database upgrade instructions](../database/README.md#upgrade-an-existing-database).

For demo accounts and workbook records, configure the backend connection below, then [load the optional test data](../database/README.md#load-the-optional-test-data).

## Configure and run the backend

From the repository root, install the backend dependencies:

```sh
cd backend
npm install
```

On first setup, copy `.env.example` to `.env` in the `backend` directory. Set `DB_USER` and `DB_PASSWORD` to your local MySQL credentials. Git ignores `.env`.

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

- `POST /api/auth/login` — checks a username and password, returns account details, and sets an eight-hour HttpOnly session cookie.
- `GET /api/auth/session` — returns the current user from a valid session cookie; used to restore frontend state after a reload.
- `POST /api/auth/logout` — revokes the current server session and clears its cookie.
- `POST /api/auth/change-password` — accepts `username`, `currentPassword`, and `newPassword`; verifies the current credential, stores a bcrypt hash, and clears `MustChangePassword`.
- `POST /api/account-requests` — submits a public account request with `firstName`, `lastName`, `phone`, `email`, `requestedRole`, and `mailingAddress` for caretakers.
- `GET /api/admin/account-requests` — returns pending account requests; requires an administrator session.
- `POST /api/admin/account-requests/approve` — accepts `firstName` and `lastName`; returns the generated username and one-time temporary password.
- `POST /api/admin/account-requests/reject` — accepts `firstName` and `lastName` and marks the pending request rejected.
- `PATCH /api/admin/accounts/:username/archive` — archives an account and revokes its sessions.
- `PATCH /api/admin/accounts/:username/profile` — updates `phone` and, for caretakers, `mailingAddress`.
- `GET /api/admin/accounts` — returns all accounts for the initial directory list.
- `GET /api/admin/accounts/search` — searches accounts using `firstName`, `lastName`, `phone`, or `q` query parameters.
- `GET /api/caretaker/children` — lists or searches active children for the signed-in primary caretaker; accepts `firstName` and/or `lastName`.
- `GET /api/caretaker/children/:firstName/:lastName` — returns an active child's profile and caretaker details only to that child's primary caretaker.
- `POST /api/caretaker/children/:firstName/:lastName/caretakers` — accepts `{ "caretaker": { "firstName": "...", "lastName": "...", "email": "...", "phone": "...", "mailingAddress": "..." } }` and creates/reuses a caretaker profile and authorizes it for the child; no user account is required. Only the primary caretaker may add one.
- `DELETE /api/caretaker/children/:firstName/:lastName/caretakers/:caretakerFirstName/:caretakerLastName` — revokes a secondary caretaker's access; only the primary caretaker may remove one.
- `POST /api/caretaker/children/enrollment-requests` — creates a pending enrollment request using child details; the signed-in caretaker is used as the primary caretaker.
- `POST /api/caretaker/children/:firstName/:lastName/removal-requests` — creates a pending removal request.
- `GET /api/staff/child-requests` — lists pending enrollment and removal requests for staff review.
- `PATCH /api/staff/child-requests/:requestId` — accepts `{ "status": "Approved" }` or `{ "status": "Rejected" }`; approval enrolls or archives the child transactionally.
- `GET /api/health` — queries the database and returns the child count.

Authentication requests pass through the auth route, `SmartChildrenMain`, and
`AccountService`. Account management routes use the same controller and service,
with administrator access checked against the persisted session. Approval generates
a temporary password returned once in the response; the new account must change it
on first login. Session tokens are random, stored in the browser as HttpOnly cookies,
and persisted in `USER_SESSION` as SHA-256 hashes.

Run the backend tests with `npm test` from the `backend` directory. They mock
database queries and do not require a running MySQL server.
