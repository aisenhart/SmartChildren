import { Navigate, Route, Routes } from "react-router-dom";
import { useState } from "react";
import ChangePasswordModal from "../components/ChangePasswordModal";
import ChildrenPage from "../pages/children/ChildrenPage";
import ChildrenProfilePage from "../pages/children/ChildrenProfilePage";
import EditChildPaymentPage from "../pages/children/EditChildPaymentPage";
import RequestsPage from "../pages/requests/RequestsPage";
import SideMenu from "../components/SideMenu";
import StaffHomePage from "../pages/staff/StaffHomePage";
import useRequests from "../hooks/useRequests";
import useUsers from "../hooks/useUsers";
import useChildren from "../hooks/useChildren";
import AttendancePage from "../pages/attendance/AttendancePage";

export default function StaffPortal({ currentUser, logOut, onChangePassword }) {
  const { users } = useUsers();
  const { requests, updateRequestStatus } = useRequests("child");
  const { children, addChild, removeChild, updateChildPaymentInfo, addChildPaymentRecord, recordAttendance } = useChildren();
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="app-layout">
      <SideMenu
        currentUser={currentUser}
        logOut={logOut}
        onOpenPasswordModal={() => setIsModalOpen(true)}
        role="Staff"
      />
      <ChangePasswordModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onChangePassword={(current, next) => onChangePassword(current, next, "Staff")}      />
      <main>
        <Routes>
          <Route index element={<StaffHomePage users={users} requests={requests} children={children} />} />
          <Route path="attendance" element={<AttendancePage children={children} recordAttendance={recordAttendance} />} />
          <Route path="directory" element={<ChildrenPage children={children} />} />
          <Route path="directory/:firstName/:lastName" element={<ChildrenProfilePage children={children} addChildPaymentRecord={addChildPaymentRecord} />} />
          <Route path="directory/:firstName/:lastName/payment" element={<EditChildPaymentPage children={children} updateChildPaymentInfo={updateChildPaymentInfo} addChildPaymentRecord={addChildPaymentRecord} />} />
          <Route path="requests" element={<RequestsPage requests={requests} updateRequestStatus={updateRequestStatus} onEnroll={(request) => { addChild(request); alert(`Child ${request.firstName} ${request.lastName} was successfully enrolled.`); }} onWithdraw={(request) => { removeChild(request); alert(`Child ${request.firstName} ${request.lastName} was successfully withdrawn and archived.`); }} isStaff />} />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Routes>
      </main>
    </div>
  );
}
