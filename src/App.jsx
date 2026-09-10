import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AdminPortal from "./layouts/AdminPortal";
import LoginPage from "./pages/LoginPage";

function App() {
  const navigate = useNavigate();
  const [loggedIn, setLoggedIn] = useState(() => {
    return sessionStorage.getItem("smart-children-login") === "verified";
  });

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
