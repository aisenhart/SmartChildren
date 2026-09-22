import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AdminPortal from "./layouts/AdminPortal";
import CaretakerPortal from "./layouts/CaretakerPortal";
import StaffPortal from "./layouts/StaffPortal";
import LoginPage from "./pages/LoginPage";

function homePathForRole(role) {
  if (role === "Administrator") return "/admin";
  if (role === "Caretaker") return "/caretaker";
  return "/staff";
}

function App() {
  const navigate = useNavigate();
  const [userRole, setUserRole] = useState(() => {
    return sessionStorage.getItem("smart-children-role") || "Administrator";
  });
  const [username, setUsername] = useState(() => {
    return sessionStorage.getItem("smart-children-username") || "";
  });
  const [loggedIn, setLoggedIn] = useState(() => {
    return sessionStorage.getItem("smart-children-login") === "verified";
  });

  // Persist role password state
  const [adminPassword, setAdminPassword] = useState(() => {
    return localStorage.getItem("adminPassword") || "admin123";
  });
  const [staffPassword, setStaffPassword] = useState(() => {
    return localStorage.getItem("staffPassword") || "staff123";
  });
  const [caretakerPassword, setCaretakerPassword] = useState(() => {
    return localStorage.getItem("caretakerPassword") || "caretaker123";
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

    if (activeRole === "Caretaker") {
      if (currentInput !== caretakerPassword) return false;
      localStorage.setItem("caretakerPassword", newPassword);
      setCaretakerPassword(newPassword);
      return true;
    }

    return false;
  }

  function logIn(role, signedInUsername) {
    sessionStorage.setItem("smart-children-login", "verified");
    sessionStorage.setItem("smart-children-role", role);
    sessionStorage.setItem("smart-children-username", signedInUsername);
    setUserRole(role);
    setUsername(signedInUsername);
    setLoggedIn(true);
    navigate(homePathForRole(role), { replace: true });
  }

  function logOut() {
    sessionStorage.removeItem("smart-children-login");
    sessionStorage.removeItem("smart-children-role");
    sessionStorage.removeItem("smart-children-username");
    setUserRole("");
    setLoggedIn(false);
    navigate("/login");
  }

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={loggedIn ? homePathForRole(userRole) : "/login"} replace />}
      />

      <Route
        path="/login"
        element={
          loggedIn ? (
            <Navigate to={homePathForRole(userRole)} replace />
          ) : (
            <LoginPage
              logIn={logIn}
              adminPassword={adminPassword}
              staffPassword={staffPassword}
              caretakerPassword={caretakerPassword}
            />
          )
        }
      />

      <Route
        path="/admin/*"
        element={
          loggedIn && userRole === "Administrator" ? (
            <AdminPortal logOut={logOut} onChangePassword={handlePasswordChange} />
          ) : (
            <Navigate to={loggedIn ? homePathForRole(userRole) : "/login"} replace />
          )
        }
      />

      <Route
        path="/staff/*"
        element={
          loggedIn && userRole === "Staff" ? (
            <StaffPortal logOut={logOut} onChangePassword={handlePasswordChange} />
          ) : (
            <Navigate to={loggedIn ? homePathForRole(userRole) : "/login"} replace />
          )
        }
      />

      <Route
        path="/caretaker/*"
        element={
          loggedIn && userRole === "Caretaker" ? (
            <CaretakerPortal logOut={logOut} onChangePassword={handlePasswordChange} username={username} />
          ) : (
            <Navigate to={loggedIn ? homePathForRole(userRole) : "/login"} replace />
          )
        }
      />

      <Route
        path="*"
        element={<Navigate to={loggedIn ? homePathForRole(userRole) : "/login"} replace />}
      />
    </Routes>
  );
}

export default App;