# Smart Children frontend


## Run it

```sh
npm install
npm run dev
```

Open the local URL shown by Vite. admin access details are displayed on the login screen

## Sign-in demo

Sign in with `admin` / `admin123`, then enter the email demo code `123456`.
Staff can sign in with `amorgan23` / `staff123`, then use the same email demo code.
Caretakers can sign in with `jrivera44` / `caretaker123`, then use the same email demo code.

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
