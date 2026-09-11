import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AdminPortal from "./layouts/AdminPortal";
import LoginPage from "./pages/LoginPage";

function App() {
  const navigate = useNavigate();
  const [loggedIn, setLoggedIn] = useState(() => {
    return sessionStorage.getItem("smart-children-login") === "verified";
  });

  // Persist admin password state
  const [adminPassword, setAdminPassword] = useState(() => {
    return localStorage.getItem("adminPassword") || "admin123";
  });

  function handlePasswordChange(currentInput, newPassword) {
    if (currentInput !== adminPassword) {
      return false;
    }
    localStorage.setItem("adminPassword", newPassword);
    setAdminPassword(newPassword);
    return true;
  }

  function logIn() {
    sessionStorage.setItem("smart-children-login", "verified");
    setLoggedIn(true);
    navigate("/admin", { replace: true });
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
        element={loggedIn ? <Navigate to="/admin" replace /> : <LoginPage logIn={logIn} adminPassword={adminPassword} />}
      />

      <Route
        path="/admin/*"
        element={loggedIn ? <AdminPortal logOut={logOut} onChangePassword={handlePasswordChange} /> : <Navigate to="/login" replace />}
      />

      <Route
        path="*"
        element={<Navigate to={loggedIn ? "/admin" : "/login"} replace />}
      />
    </Routes>
  );
}

export default App;
