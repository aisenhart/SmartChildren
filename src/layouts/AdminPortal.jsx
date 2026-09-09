import { Navigate, Route, Routes } from "react-router-dom";
import SideMenu from "../components/SideMenu";
import AdminHomePage from "../pages/AdminHomePage";
import UsersPage from "../pages/users/UsersPage";
import UserProfilePage from "../pages/users/UserProfilePage";
import EditUserPage from "../pages/users/EditUserPage";
import useUsers from "../hooks/useUsers";
import RequestsPage from "../pages/RequestsPage";

export default function AdminPortal({ logOut }) {
  const { users, updateUser, storageError } = useUsers();

  return (
    <div className="app-layout">
      <SideMenu logOut={logOut} />

      <main>
        {storageError && <p role="alert">{storageError}</p>}
        <Routes>
          <Route index element={<AdminHomePage users={users} />} />

          <Route path="users" element={<UsersPage users={users} />} />
          <Route path="users/:firstName/:lastName" element={<UserProfilePage users={users} />} />
          <Route path="users/:firstName/:lastName/edit" element={<EditUserPage users={users} updateUser={updateUser} />} />

          <Route path="requests" element={<RequestsPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}
