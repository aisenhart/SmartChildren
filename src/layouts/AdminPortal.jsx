import { Navigate, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";
import SideMenu from "../components/SideMenu";
import AdminHomePage from "../pages/AdminHomePage";
import UsersPage from "../pages/users/UsersPage";
import UserProfilePage from "../pages/users/UserProfilePage";
import EditUserPage from "../pages/users/EditUserPage";
import useUsers from "../hooks/useUsers";
import RequestsPage from "../pages/requests/RequestsPage";
import ChangePasswordModal from "../components/ChangePasswordModal";
import { apiRequest } from "../helpers/api";

export default function AdminPortal({ currentUser, logOut, onChangePassword}) {
  const { users, updateUser, storageError, isLoading, refreshUsers, removeUser } = useUsers();
  const [requests, setRequests] = useState([]);
  const [requestError, setRequestError] = useState("");
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(Boolean(currentUser.mustChangePassword));

  async function refreshRequests() {
    try {
      const result = await apiRequest("/api/admin/account-requests");
      setRequests(result ?? []);
      setRequestError("");
    } catch (error) {
      setRequestError(error.message || "Unable to load account requests.");
    } finally {
      setIsLoadingRequests(false);
    }
  }

  useEffect(() => {
    refreshRequests();
  }, []);

  async function handleApproveRequest(request) {
    const result = await apiRequest("/api/admin/account-requests/approve", {
      method: "POST",
      body: { firstName: request.firstName, lastName: request.lastName },
    });
    await Promise.all([refreshRequests(), refreshUsers().catch(() => {})]);
    window.alert(
      `Account approved for ${result.firstName} ${result.lastName}.\nUsername: ${result.username}\nTemporary password: ${result.temporaryPassword}\n\nProvide these credentials to the user. They must change the password after signing in.`
    );
  }

  async function handleRejectRequest(request) {
    await apiRequest("/api/admin/account-requests/reject", {
      method: "POST",
      body: { firstName: request.firstName, lastName: request.lastName },
    });
    await refreshRequests();
  }

  return (
    <div className="app-layout">
      <SideMenu currentUser={currentUser} logOut={logOut} onOpenPasswordModal={() => setIsModalOpen(true)} />
      <ChangePasswordModal
        isOpen={isModalOpen}
        isRequired={Boolean(currentUser.mustChangePassword)}
        onClose={() => setIsModalOpen(false)}
        onChangePassword={(current, next) => onChangePassword(current, next)}
      />
      <main>
        {(storageError || requestError) && <p role="alert">{storageError || requestError}</p>}
        <Routes>
          <Route index element={isLoading ? <p role="status">Loading users...</p> : <AdminHomePage users={users} />} />

          <Route path="users" element={<UsersPage users={users} />} />
          <Route path="users/:firstName/:lastName" element={<UserProfilePage users={users} removeUser={removeUser} />} />
          <Route path="users/:firstName/:lastName/edit" element={<EditUserPage users={users} updateUser={updateUser} />} />

          <Route path="requests" element={isLoadingRequests
            ? <p role="status">Loading account requests...</p>
            : <RequestsPage requests={requests} onApprove={handleApproveRequest} onReject={handleRejectRequest} />}
          />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}
