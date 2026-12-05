# Smart Children backend

The backend is an Express API that connects to the MySQL `smart_children` database. The frontend sends `/api` requests through the Vite development proxy to this API.

## Prerequisites

- Node.js and npm
- MySQL Server and MySQL Workbench 

## Set up the database

1. Start your local MySQL Server and connect to it in MySQL Workbench.
2. Open `database/schema.sql` from the repository root and run the entire script.
3. Refresh the **Schemas** panel and confirm that `smart_children` contains empty tables.



## Configure and run the backend

From the repository root, install the backend dependencies.

```sh
npm install --prefix backend
```

On first setup, copy `.env.example` to `.env` in the `backend` directory. Set `DB_USER` and `DB_PASSWORD` to your local MySQL credentials. Git ignores `.env`.

Start the API from the repository root.

```sh
npm run backend
```

The API listens on `http://localhost:5100`. You can check the database connection with `http://localhost:5100/api/health`; a successful response includes the number of children in the database.

## Run the frontend

Open a second terminal at the repository root. Install the frontend dependencies on first use with `npm install`, then start the frontend.

```sh
npm run frontend
```

Open the local URL printed by Vite. Its `/api` proxy forwards API calls to `http://localhost:5100`, so keep the backend running while using the frontend login.

When you sign in, enter the four digit code printed in the backend terminal. The code expires after five minutes.

## API

- `POST /api/auth/login` checks the credentials, prints a verification code in the backend terminal, and returns HTTP 202 with a pending-challenge cookie.
- `POST /api/auth/verify` accepts `code` as a four-character digit string. A valid code consumes the challenge and returns the user with an eight-hour HttpOnly session cookie.
- `POST /api/auth/resend` prints a replacement code in the backend terminal.
- `GET /api/auth/session` — returns the current user from a valid session cookie; used to restore frontend state after a reload.
- `POST /api/auth/logout` — revokes the current server session and clears its cookie.
- `POST /api/auth/change-password` accepts `currentPassword` and `newPassword` for the verified session owner. It clears the first-login flag, other sessions, and outstanding verification codes.
- `POST /api/account-requests` — submits a public account request with `firstName`, `lastName`, `phone`, `email`, `requestedRole`, and `mailingAddress` for caretakers.
- `POST /api/account-removal-requests` queues removal of the signed-in staff member or caretaker.
- `POST /api/admin/accounts/:username/removal-requests` queues a selected staff or caretaker account.
- `GET /api/admin/account-requests?type=All|New|Remove` lists pending account requests for administrators, oldest first. `All` includes account creations and removals. Omitting `type` selects `New`.
- `POST /api/admin/account-requests/approve` accepts `firstName`, `lastName`, and the queue’s `createdOn` timestamp. New account approval returns the username and prints the username and temporary password in the backend terminal. The `type` field selects `New` or `Remove` for both review endpoints.
- `POST /api/admin/account-requests/reject` — rejects the pending request with the supplied `firstName`, `lastName`, and `createdOn`. Both review endpoints continue to accept a name alone when exactly one pending new-account request matches.
- `PATCH /api/admin/accounts/:username/archive` — approves an existing pending removal and revokes its sessions. A primary caretaker with active children cannot be archived.
- `PATCH /api/admin/accounts/:username/profile` — updates `phone`, `email`, and caretaker `mailingAddress`. Changing an email invalidates that user’s pending sign-in codes.
- `GET /api/admin/accounts` — returns all accounts for the initial directory list.
- `GET /api/admin/accounts/search` — searches accounts using `firstName`, `lastName`, `phone`, or `q` query parameters.
- `GET /api/caretaker/children` — lists or searches active children for the signed-in primary caretaker; accepts `firstName` and/or `lastName`.
- `GET /api/caretaker/children/:firstName/:lastName` — returns an active child's profile and caretaker details only to that child's primary caretaker.
- `POST /api/caretaker/children/:firstName/:lastName/caretakers` — accepts `{ "caretaker": { "firstName": "...", "lastName": "...", "email": "...", "phone": "...", "mailingAddress": "..." } }` and creates/reuses a caretaker profile and authorizes it for the child; no user account is required. Only the primary caretaker may add one.
- `DELETE /api/caretaker/children/:firstName/:lastName/caretakers/:caretakerFirstName/:caretakerLastName` — revokes a secondary caretaker's access; only the primary caretaker may remove one.
- `POST /api/caretaker/children/enrollment-requests` — creates a pending enrollment request using child details; the signed-in caretaker is used as the primary caretaker. Add secondary caretakers to the child after staff approves the enrollment.
- `POST /api/caretaker/children/:firstName/:lastName/removal-requests` — creates a pending removal request.
- `GET /api/staff/child-requests` — lists pending enrollment and removal requests for staff review.
- `PATCH /api/staff/child-requests/:requestId` — accepts `{ "status": "Approved" }` or `{ "status": "Rejected" }`; approval enrolls or archives the child transactionally.
- `GET /api/staff/children` returns the staff directory and today's visits. The response includes the facility date in MySQL's local time.
- `GET /api/staff/attendance?date=YYYY-MM-DD&name=...` searches earlier visits by day, child name, or both. A visit spanning midnight appears on both days.
- `GET /api/staff/children/:firstName/:lastName/attendance` returns a child's recorded visits.
- `POST /api/staff/children/:firstName/:lastName/attendance` records `action` (`in` or `out`), the selected `caretaker` names, roster `date`, and `expectedDropoff` (the latest drop-off in the current roster or `null`). The database supplies the event time. Set the MySQL server time zone to the facility's time zone for day reports.
- `GET /api/health` — queries the database and returns the child count.


| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/staff/children/:firstName/:lastName/bills` | Child ledger and installment history, including withdrawn children |
| GET | `/api/staff/archived-billing?name=...` | Find withdrawn children with bills by name |
| POST | `/api/staff/children/:firstName/:lastName/bills/:billDate/payments/:paidOn/corrections` | Record a corrected receipt total with `correctedAmount`, `expectedAmountPaid` and `reason` |
| POST | `/api/staff/children/:firstName/:lastName/bills` | Create a bill with `dueOn` and `amountDue` |
| PATCH | `/api/staff/children/:firstName/:lastName/bills/:billDate` | Update the due date and amount while preserving payments |
| GET | `/api/caretaker/billing-summary` | Outstanding balance per child for the signed-in primary caretaker |
| GET | `/api/caretaker/children/:firstName/:lastName/bills` | Family's ledger for that child |
| POST | `/api/caretaker/children/:firstName/:lastName/bills/:billDate/payments` | Validate a test card and record an installment |
