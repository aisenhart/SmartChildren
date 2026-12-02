import { Navigate, Route, Routes } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import ChangePasswordModal from "../components/ChangePasswordModal";
import ChildrenPage from "../pages/children/ChildrenPage";
import ChildrenProfilePage from "../pages/children/ChildrenProfilePage";
import RequestsPage from "../pages/requests/RequestsPage";
import SideMenu from "../components/SideMenu";
import StaffHomePage from "../pages/staff/StaffHomePage";
import useUsers from "../hooks/useUsers";
import useChildren from "../hooks/useChildren";
import AttendancePage from "../pages/attendance/AttendancePage";
import UserProfilePage from "../pages/users/UserProfilePage";
import { apiRequest } from "../helpers/api";

export default function StaffPortal({ currentUser, logOut, onChangePassword }) {
  const { users } = useUsers();
  const { children, addChildPaymentDue, updateChildPaymentRecord, recordAttendance } = useChildren(currentUser.role);
  const [requests, setRequests] = useState([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [requestError, setRequestError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(Boolean(currentUser.mustChangePassword));

  const refreshRequests = useCallback(async () => {
    try {
      const result = await apiRequest("/api/staff/child-requests");
      setRequests(result ?? []);
      setRequestError("");
    } catch (error) {
      setRequestError(error.message || "Unable to load child requests.");
    } finally {
      setIsLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    refreshRequests();
  }, [refreshRequests]);

  async function processRequest(request, status) {
    await apiRequest(`/api/staff/child-requests/${encodeURIComponent(request.requestId)}`, {
      method: "PATCH",
      body: { status },
    });
    await refreshRequests();
  }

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
        isRequired={Boolean(currentUser.mustChangePassword)}
        onClose={() => setIsModalOpen(false)}
        onChangePassword={(current, next) => onChangePassword(current, next)}
      />
      <main>
        {requestError && <p role="alert">{requestError}</p>}
        <Routes>
          <Route index element={<StaffHomePage users={users} requests={requests} children={children} />} />
          <Route path="profile" element={<UserProfilePage users={users} currentUser={currentUser} isSelfProfile backPath="/staff" />} />
          <Route path="attendance" element={<AttendancePage children={children} recordAttendance={recordAttendance} />} />
          <Route path="directory" element={<ChildrenPage children={children} />} />
          <Route path="directory/:firstName/:lastName" element={<ChildrenProfilePage children={children} addChildPaymentDue={addChildPaymentDue} updateChildPaymentRecord={updateChildPaymentRecord} />} />
          <Route path="requests" element={isLoadingRequests
            ? <p role="status">Loading child requests...</p>
            : <RequestsPage requests={requests} onDecision={processRequest} isStaff />}
          />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Routes>
      </main>
    </div>
  );
}
