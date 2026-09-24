import { Navigate, Route, Routes } from "react-router-dom";
import { useState } from "react";
import SideMenu from "../components/SideMenu";
import AdminHomePage from "../pages/AdminHomePage";
import UsersPage from "../pages/users/UsersPage";
import UserProfilePage from "../pages/users/UserProfilePage";
import EditUserPage from "../pages/users/EditUserPage";
import useUsers from "../hooks/useUsers";
import useRequests from "../hooks/useRequests";
import RequestsPage from "../pages/requests/RequestsPage";
import ChangePasswordModal from "../components/ChangePasswordModal";

export default function AdminPortal({ currentUser, logOut, onChangePassword}) {
  const { users, updateUser, storageError, addUser, removeUser } = useUsers();
  const { requests, updateRequestStatus } = useRequests("account");
  const [isModalOpen, setIsModalOpen] = useState(false);

   function handleApproveRequest(request) {
    try {
      if (request.type === "New") {
        const credentials = addUser(request);
        updateRequestStatus(request.requestId, "Approved");
        alert(
          `User ${request.firstName} ${request.lastName} has been added successfully.`
        );
      } else if (request.type === "Remove") {
        if (request.isPrimaryCaretaker) {
          throw new Error("Cannot remove a primary caretaker.");
        }
        removeUser(request.firstName, request.lastName);
        alert(`User ${request.firstName} ${request.lastName} has been archived.`);
      }
    } catch (error) {
      throw error;
    }
  }

  return (
    <div className="app-layout">
      <SideMenu currentUser={currentUser} logOut={logOut} onOpenPasswordModal={() => setIsModalOpen(true)} />
      <ChangePasswordModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onChangePassword={(current, next) => onChangePassword(current, next, "Administrator", currentUser.username)}      />
      <main>
        {storageError && <p role="alert">{storageError}</p>}
        <Routes>
          <Route index element={<AdminHomePage users={users} />} />

          <Route path="users" element={<UsersPage users={users} />} />
          <Route path="users/:firstName/:lastName" element={<UserProfilePage users={users} removeUser={removeUser} />} />
          <Route path="users/:firstName/:lastName/edit" element={<EditUserPage users={users} updateUser={updateUser} />} />

          <Route path="requests" element={<RequestsPage requests={requests} updateRequestStatus={updateRequestStatus} onApprove={handleApproveRequest} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}
