import { Navigate, Route, Routes } from "react-router-dom";
import { useState } from "react";
import ChangePasswordModal from "../components/ChangePasswordModal";
import RequestsPage from "../pages/requests/RequestsPage";
import SideMenu from "../components/SideMenu";
import StaffHomePage from "../pages/staff/StaffHomePage";
import useRequests from "../hooks/useRequests";
import useUsers from "../hooks/useUsers";

export default function StaffPortal({ logOut, onChangePassword }) {
  const { users } = useUsers();
  const { requests, updateRequestStatus } = useRequests("child");
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="app-layout">
      <SideMenu
        logOut={logOut}
        onOpenPasswordModal={() => setIsModalOpen(true)}
        role="Staff"
      />
      <ChangePasswordModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onChangePassword={onChangePassword}
      />
      <main>
        <Routes>
          <Route index element={<StaffHomePage users={users} requests={requests} />} />
          <Route path="requests" element={<RequestsPage requests={requests} updateRequestStatus={updateRequestStatus} />} />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Routes>
      </main>
    </div>
  );
}
