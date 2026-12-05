import { Navigate, Route, Routes, useMatch } from "react-router-dom";
import { useState } from "react";
import SideMenu from "../components/SideMenu";
import AdminHomePage from "../pages/AdminHomePage";
import UsersPage from "../pages/users/UsersPage";
import UserProfilePage from "../pages/users/UserProfilePage";
import EditUserPage from "../pages/users/EditUserPage";
import useRequestQueue from "../hooks/useRequestQueue";
import useUsers from "../hooks/useUsers";
import RequestsPage from "../pages/requests/RequestsPage";
import ChangePasswordModal from "../components/ChangePasswordModal";
import { apiRequest } from "../helpers/api";

export default function AdminPortal({ currentUser, logOut, onChangePassword}) {
  const { users, updateUser, storageError, isLoading, refreshUsers, requestRemoval } = useUsers();
  const [queueType, setQueueType] = useState("All");
  const onRequestsPage = Boolean(useMatch("/admin/requests"));
  const queue = useRequestQueue(`/api/admin/account-requests?type=${queueType}`, onRequestsPage);
  const [isModalOpen, setIsModalOpen] = useState(Boolean(currentUser.mustChangePassword));

  async function handleApproveRequest(request) {
    const result = await apiRequest("/api/admin/account-requests/approve", {
      method: "POST",
      body: { firstName: request.firstName, lastName: request.lastName, createdOn: request.createdOn, type: request.type },
    });
    await Promise.all([queue.onRetry(), refreshUsers().catch(() => {})]);
    return request.type === "Remove"
      ? `Account removal approved for ${request.firstName} ${request.lastName}.`
      : `Account approved for ${request.firstName} ${request.lastName}. Sign in as ${result.username} with the temporary password printed in the backend terminal.`;
  }

  async function handleRejectRequest(request) {
    await apiRequest("/api/admin/account-requests/reject", {
      method: "POST",
      body: { firstName: request.firstName, lastName: request.lastName, createdOn: request.createdOn, type: request.type },
    });
    await queue.onRetry();
    return `Account ${request.type === "Remove" ? "removal" : "creation"} request rejected for ${request.firstName} ${request.lastName}.`;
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
        {!onRequestsPage && isLoading ? <p role="status">Loading users...</p> :
          !onRequestsPage && storageError ? <div><p role="alert">{storageError}</p>
            <button type="button" onClick={() => refreshUsers().catch(() => {})}>Retry</button></div> :
          <Routes>
          <Route index element={<AdminHomePage users={users} />} />

          <Route path="users" element={<UsersPage users={users} />} />
          <Route path="users/:username" element={<UserProfilePage users={users} requestRemoval={requestRemoval} />} />
          <Route path="users/:username/edit" element={<EditUserPage users={users} updateUser={updateUser} />} />

          <Route path="requests" element={<RequestsPage {...queue} queueType={queueType}
            onQueueTypeChange={setQueueType} onApprove={handleApproveRequest} onReject={handleRejectRequest} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>}
      </main>
    </div>
  );
}
