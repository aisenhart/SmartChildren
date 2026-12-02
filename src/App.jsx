import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AdminPortal from "./layouts/AdminPortal";
import CaretakerPortal from "./layouts/CaretakerPortal";
import StaffPortal from "./layouts/StaffPortal";
import ChangePasswordModal from "./components/ChangePasswordModal";
import LoginPage from "./pages/LoginPage";
import { apiRequest } from "./helpers/api";

function homePathForRole(role) {
  if (role === "Administrator") return "/admin";
  if (role === "Caretaker") return "/caretaker";
  return "/staff";
}

function App() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const userRole = currentUser?.role;
  const loggedIn = Boolean(currentUser);

  useEffect(() => {
    let active = true;
    apiRequest("/api/auth/session")
      .then((user) => {
        if (active) setCurrentUser(user);
      })
      .catch(() => {
        if (active) setCurrentUser(null);
      })
      .finally(() => {
        if (active) setIsLoadingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handlePasswordChange(currentPassword, newPassword) {
    if (!currentUser?.username) throw new Error("Please sign in again to change your password.");

    await apiRequest("/api/auth/change-password", {
      method: "POST",
      body: {
        currentPassword,
        newPassword,
      },
    });

    const updatedUser = { ...currentUser, mustChangePassword: false };
    setCurrentUser(updatedUser);
    return true;
  }

  function logIn({ username, firstName, lastName, role, email, phone, address, mustChangePassword }) {
    const user = { username, firstName, lastName, role, email, phone, address, mustChangePassword: Boolean(mustChangePassword) };
    setCurrentUser(user);
    navigate(homePathForRole(role), { replace: true });
  }

  async function logOut() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear the local view even if the server is temporarily unreachable.
    } finally {
      setCurrentUser(null);
      navigate("/login", { replace: true });
    }
  }

  if (isLoadingSession) return <p role="status">Checking your session...</p>;

  if (currentUser?.mustChangePassword) {
    return <ChangePasswordModal isOpen isRequired onChangePassword={handlePasswordChange} />;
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
