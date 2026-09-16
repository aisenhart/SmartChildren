import { Navigate, Route, Routes } from "react-router-dom";
import { useState } from "react";
import ChangePasswordModal from "../components/ChangePasswordModal";
import RequestsPage from "../pages/requests/RequestsPage";
import SideMenu from "../components/SideMenu";
import StaffHomePage from "../pages/staff/StaffHomePage";
import useRequests from "../hooks/useRequests";
import useUsers from "../hooks/useUsers";
import useChildren from "../hooks/useChildren";

export default function StaffPortal({ logOut, onChangePassword }) {
  const { users } = useUsers();
  const { requests, updateRequestStatus } = useRequests("child");
  const { children, addChild, removeChild } = useChildren();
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
          <Route index element={<StaffHomePage users={users} requests={requests} children={children} />} />
          <Route path="requests" element={<RequestsPage requests={requests} updateRequestStatus={updateRequestStatus} onEnroll={(request) => { addChild(request); alert(`Child ${request.firstName} ${request.lastName} was successfully enrolled.`); }} onWithdraw={(request) => { removeChild(request); alert(`Child ${request.firstName} ${request.lastName} was successfully withdrawn and archived.`); }} isStaff />} />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Routes>
      </main>
    </div>
  );
}
