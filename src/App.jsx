import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import Navigation from "./components/SideMenu";
import HomePage from "./pages/AdminHomePage";
import LoginPage from "./pages/LoginPage";
import UsersPage from "./pages/UsersPage";
import UserProfilePage from "./pages/UserProfilePage";
import EditUserPage from "./pages/EditUserPage";
import { sampleUsers } from "./data/sampleUsers";

// Main application and routes

function AdminPortal({ logOut }) {
  // Load saved users when the administrator opens the app
  const [users, setUsers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("smart-children-users-v1"));
      if (Array.isArray(saved)) {
        // Use current sample names and the saved contact info 
        return sampleUsers.map((user) => {
          const savedUser = saved.find((item) => item.username === user.username);
          if (savedUser) {
            return {
              ...user,
              email: savedUser.email,
              phone: savedUser.phone,
              address: savedUser.address,
            };
          }
          return user;
        });
      }
      return sampleUsers;
    } catch {
      return sampleUsers;
    }
  });
  const [storageError, setStorageError] = useState("");

  // Replace the edited user, then save the list in the browser
  function updateUser(firstName, lastName, changes) {
    const updatedUsers = users.map((user) => {
      if (user.firstName === firstName && user.lastName === lastName) {
        return { ...user, ...changes };
      }
      return user;
    });

    setUsers(updatedUsers);

    try {
      localStorage.setItem("smart-children-users-v1", JSON.stringify(updatedUsers));
      setStorageError("");
    } catch {
      setStorageError("Browser storage is unavailable. Changes will not survive leaving this session.");
    }
  }

  return (
    <div className="app-layout">
      <Navigation logOut={logOut} />

      <main>
        {storageError && <p role="alert">{storageError}</p>}
        <Routes>
          <Route index element={<HomePage />} />

          <Route path="users" element={<UsersPage users={users} />} />
          <Route path="users/:firstName/:lastName" element={<UserProfilePage users={users} />} />
          <Route path="users/:firstName/:lastName/edit" element={<EditUserPage users={users} updateUser={updateUser} />} />

          {/* Add the Requests route here when it is ready. */}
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
