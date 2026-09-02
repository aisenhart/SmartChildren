import { useState } from "react";
import { Navigate, NavLink, Route, Routes, useNavigate } from "react-router-dom";


// Navigation shown after login

function Navigation({ logOut }) {
  function links() {
    return (
      <>
        <NavLink
          className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}
          end
          to="/admin"
        >
          Home
        </NavLink>

        {/* Add Requests page link*/}
        <button className="nav-link" type="button">
          Requests
        </button>

        {/* Add the Users page link */}
        <button className="nav-link" type="button">
          Users
        </button>
      </>
    );
  }

  return (
    <>
      <aside className="side-nav">
        <div>
          <strong className="brand">Smart Children</strong>
          <p>Administrator Portal</p>
        </div>

        <nav>{links()}</nav>

        <button className="sign-out" onClick={logOut} type="button">
          Sign out
        </button>
      </aside>

    </>
  );
}


// Login page

function LoginPage({ logIn }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  function handleLogin(event) {
    event.preventDefault();

    if (!username || !password) {
      setMessage("Please enter a username and password.");
      return;
    }

    if (username !== "admin" || password !== "admin123") {
      setMessage("The username or password is incorrect.");
      return;
    }

    logIn();
  }

  return (
    <div className="login-page">
      <section className="login-intro">
        <strong className="brand">Smart Children</strong>
        <h1>Administrator Portal</h1>
        <p>Sign in to access the administrator workspace.</p>
      </section>

      <section className="login-form-area">
        <form className="login-box" onSubmit={handleLogin}>
          <h2>Sign in</h2>
          <p className="demo-login">Demo login: admin / admin123</p>

          {message && <p className="error-message">{message}</p>}

          <label>
            Username
            <input
              onChange={(event) => setUsername(event.target.value)}
              value={username}
            />
          </label>

          <label>
            Password
            <input
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
          </label>

          <button className="primary-button" type="submit">Sign in</button>
        </form>
      </section>
    </div>
  );
}


// Home page

function HomePage() {
  return (
    <div className="page">
      <h1>Welcome, Administrator</h1>

      <section className="welcome-card">
        <h2>Information / welcome card</h2>
        <p>Important Info</p>
      </section>

      {/* dashboard cards, request counts, or recent activity here */}
    </div>
  );
}


// Main application and routes

function AdminPortal({ logOut }) {
  return (
    <div className="app-layout">
      <Navigation logOut={logOut} />

      <main>
        <Routes>
          <Route index element={<HomePage />} />

          {/* Add Routes for Requests and Users */}
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  const navigate = useNavigate();
  const [loggedIn, setLoggedIn] = useState(() => {
    return sessionStorage.getItem("smart-children-login") === "true";
  });

  function logIn() {
    sessionStorage.setItem("smart-children-login", "true");
    setLoggedIn(true);
    navigate("/admin");
  }

  function logOut() {
    sessionStorage.removeItem("smart-children-login");
    setLoggedIn(false);
    navigate("/login");
  }

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={loggedIn ? "/admin" : "/login"} replace />}
      />

      <Route
        path="/login"
        element={loggedIn ? <Navigate to="/admin" replace /> : <LoginPage logIn={logIn} />}
      />

      <Route
        path="/admin/*"
        element={loggedIn ? <AdminPortal logOut={logOut} /> : <Navigate to="/login" replace />}
      />

      <Route
        path="*"
        element={<Navigate to={loggedIn ? "/admin" : "/login"} replace />}
      />
    </Routes>
  );
}

export default App;
