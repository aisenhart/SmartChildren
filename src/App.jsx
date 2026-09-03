import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import Navigation from "./components/SideMenu";
import HomePage from "./pages/AdminHomePage";
import LoginPage from "./pages/LoginPage";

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
