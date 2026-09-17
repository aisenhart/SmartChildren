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

  // Persist admin & staff password state
  const [adminPassword, setAdminPassword] = useState(() => {
    return localStorage.getItem("adminPassword") || "admin123";
  });
  const [staffPassword, setStaffPassword] = useState(() => {
    return localStorage.getItem("staffPassword") || "staff123";
  });

  function handlePasswordChange(currentInput, newPassword, targetRole) {
    const activeRole = targetRole || userRole;
    
    if (activeRole === "Administrator") {
      if (currentInput !== adminPassword) return false;
      localStorage.setItem("adminPassword", newPassword);
      setAdminPassword(newPassword);
      return true;
    }

    if (activeRole === "Staff") {
      if (currentInput !== staffPassword) return false;
      localStorage.setItem("staffPassword", newPassword);
      setStaffPassword(newPassword);
      return true;
    }

    return false;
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
    setUserRole("");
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
        element={
          loggedIn ? (
            <Navigate to={userRole === "Administrator" ? "/admin" : "/staff"} replace />
          ) : (
            <LoginPage logIn={logIn} adminPassword={adminPassword} staffPassword={staffPassword} />
          )
        }
      />

      <Route
        path="/admin/*"
        element={
          loggedIn && userRole === "Administrator" ? (
            <AdminPortal logOut={logOut} onChangePassword={handlePasswordChange} />
          ) : (
            <Navigate to={loggedIn ? "/staff" : "/login"} replace />
          )
        }
      />

      <Route
        path="/staff/*"
        element={
          loggedIn && userRole === "Staff" ? (
            <StaffPortal logOut={logOut} onChangePassword={handlePasswordChange} />
          ) : (
            <Navigate to={loggedIn ? "/admin" : "/login"} replace />
          )
        }
      />

      <Route
        path="*"
        element={<Navigate to={loggedIn ? (userRole === "Administrator" ? "/admin" : "/staff") : "/login"} replace />}
      />
    </Routes>
  );
}

export default App;