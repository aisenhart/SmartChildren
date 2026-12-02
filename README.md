# Smart Children frontend


## Run it

```sh
npm install
npm run dev
```

Open the local URL shown by Vite with the [backend API running](backend/README.md#configure-and-run-the-backend).

## Sign-in demo

To sign in, use an account from the [optional database seed](database/README.md#load-the-optional-test-data) from `backend/seed-credentials.csv` and enter the demo verification code `123456`. On first login, change the temporary password.

## Build it

```sh
npm run build
```

The frontend uses React, Vite, React Router, and plain CSS.

## Project structure

- `src/App.jsx`: application routes and login state.
- `src/layouts/`: admin portal layout and its routes.
- `src/pages/`: page components and their CSS modules; related user pages live in `users/`.
- `src/components/`: reusable interface components and their CSS modules.
- `src/hooks/`: shared state logic, including user updates and browser storage.
- `src/data/`: sample user records.
- `src/styles.css`: global styles.
- `public/`: static images served directly by Vite.
- `docs/`: project reference documents.

`dist/` contains generated production files, and `node_modules/` contains installed dependencies. Both are ignored by Git.
