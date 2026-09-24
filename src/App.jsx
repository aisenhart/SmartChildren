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
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("smart-children-user"));
      return saved?.username && ["Administrator", "Staff", "Caretaker"].includes(saved.role) ? saved : null;
    } catch {
      return null;
    }
  });
  const userRole = currentUser?.role;
  const loggedIn = Boolean(currentUser);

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

  function logIn({ username, firstName, lastName, role }) {
    const user = { username, firstName, lastName, role };
    sessionStorage.setItem("smart-children-user", JSON.stringify(user));
    sessionStorage.setItem("smart-children-login", "verified");
    sessionStorage.setItem("smart-children-role", role);
    sessionStorage.setItem("smart-children-username", username);
    setCurrentUser(user);
    navigate(homePathForRole(role), { replace: true });
  }

  function logOut() {
    sessionStorage.removeItem("smart-children-login");
    sessionStorage.removeItem("smart-children-role");
    sessionStorage.removeItem("smart-children-user");
    sessionStorage.removeItem("smart-children-username");
    setCurrentUser(null);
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
            <AdminPortal currentUser={currentUser} logOut={logOut} onChangePassword={handlePasswordChange} />
          ) : (
            <Navigate to={loggedIn ? homePathForRole(userRole) : "/login"} replace />
          )
        }
      />

      <Route
        path="/staff/*"
        element={
          loggedIn && userRole === "Staff" ? (
            <StaffPortal currentUser={currentUser} logOut={logOut} onChangePassword={handlePasswordChange} />
          ) : (
            <Navigate to={loggedIn ? homePathForRole(userRole) : "/login"} replace />
          )
        }
      />

      <Route
        path="/caretaker/*"
        element={
          loggedIn && userRole === "Caretaker" ? (
            <CaretakerPortal currentUser={currentUser} logOut={logOut} onChangePassword={handlePasswordChange} />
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
