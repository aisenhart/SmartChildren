import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AdminPortal from "./layouts/AdminPortal";
import StaffPortal from "./layouts/StaffPortal";
import LoginPage from "./pages/LoginPage";

function App() {
  const navigate = useNavigate();
  const [userRole, setUserRole] = useState(() => {
    return sessionStorage.getItem("smart-children-role") || "Administrator";
  });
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

  function logIn(role) {
    sessionStorage.setItem("smart-children-login", "verified");
    sessionStorage.setItem("smart-children-role", role);
    setUserRole(role);
    setLoggedIn(true);
    navigate(role === "Administrator" ? "/admin" : "/staff", { replace: true });
  }

  function logOut() {
    sessionStorage.removeItem("smart-children-login");
    sessionStorage.removeItem("smart-children-role");
    setLoggedIn(false);
    navigate("/login");
  }

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={loggedIn ? (userRole === "Administrator" ? "/admin" : "/staff") : "/login"} replace />}
      />

      <Route
        path="/login"
        element={loggedIn ? <Navigate to={userRole === "Administrator" ? "/admin" : "/staff"} replace /> : <LoginPage logIn={logIn} adminPassword={adminPassword} />}
      />

      <Route
        path="/admin/*"
        element={loggedIn && userRole === "Administrator" ? <AdminPortal logOut={logOut} onChangePassword={handlePasswordChange} /> : <Navigate to={loggedIn ? "/staff" : "/login"} replace />}
      />

      <Route
        path="/staff/*"
        element={loggedIn && userRole === "Staff" ? <StaffPortal logOut={logOut} onChangePassword={handlePasswordChange} /> : <Navigate to={loggedIn ? "/admin" : "/login"} replace />}
      />

      <Route
        path="*"
        element={<Navigate to={loggedIn ? (userRole === "Administrator" ? "/admin" : "/staff") : "/login"} replace />}
      />
    </Routes>
  );
}

export default App;
