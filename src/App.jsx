import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AdminPortal from "./layouts/AdminPortal";
import CaretakerPortal from "./layouts/CaretakerPortal";
import StaffPortal from "./layouts/StaffPortal";
import LoginPage from "./pages/LoginPage";
import { sampleUsers } from "./data/sampleUsers";

const defaultPasswords = {
  Administrator: "admin123",
  Staff: "staff123",
  Caretaker: "caretaker123",
};

function loadUserPasswords() {
  try {
    const savedPasswords = JSON.parse(localStorage.getItem("smart-children-passwords-v1"));
    if (savedPasswords && typeof savedPasswords === "object" && !Array.isArray(savedPasswords)) {
      return savedPasswords;
    }

    const legacyPasswords = {
      Administrator: localStorage.getItem("adminPassword"),
      Staff: localStorage.getItem("staffPassword"),
      Caretaker: localStorage.getItem("caretakerPassword"),
    };

    return sampleUsers.reduce((passwords, user) => {
      const legacyPassword = legacyPasswords[user.role];
      if (legacyPassword) passwords[user.username] = legacyPassword;
      return passwords;
    }, {});
  } catch {
    return {};
  }
}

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

  const [userPasswords, setUserPasswords] = useState(loadUserPasswords);

  function handlePasswordChange(currentInput, newPassword, targetRole, targetUsername) {
    const activeRole = targetRole || userRole;
    const username = targetUsername || currentUser?.username;
    const expectedPassword = userPasswords[username] || defaultPasswords[activeRole];

    if (!username || currentInput !== expectedPassword) return false;

    const updatedPasswords = { ...userPasswords, [username]: newPassword };
    setUserPasswords(updatedPasswords);
    localStorage.setItem("smart-children-passwords-v1", JSON.stringify(updatedPasswords));
    return true;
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
              userPasswords={userPasswords}
              defaultPasswords={defaultPasswords}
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
