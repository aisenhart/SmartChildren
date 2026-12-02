import { Navigate, Route, Routes, useLocation, matchPath } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import ChangePasswordModal from "../components/ChangePasswordModal";
import ChildrenPage from "../pages/children/ChildrenPage";
import useRequestQueue from "../hooks/useRequestQueue";
import ArchivedBillingPage from "../pages/staff/ArchivedBillingPage";
import StaffChildProfile from "../pages/staff/StaffChildProfile";
import RequestsPage from "../pages/requests/RequestsPage";
import SideMenu from "../components/SideMenu";
import StaffHomePage from "../pages/staff/StaffHomePage";
import AttendancePage from "../pages/attendance/AttendancePage";
import UserProfilePage from "../pages/users/UserProfilePage";
import { apiRequest } from "../helpers/api";

export default function StaffPortal({ currentUser, logOut, onChangePassword }) {
  const [roster, setRoster] = useState(null);
  const [rosterError, setRosterError] = useState("");
  const latestRosterRequest = useRef(0);
  const { pathname } = useLocation();
  const queueRoute = ["/staff", "/staff/requests"].some((path) => matchPath(path, pathname)) ? pathname : null;
  const queue = useRequestQueue("/api/staff/child-requests", queueRoute);
  const [isModalOpen, setIsModalOpen] = useState(Boolean(currentUser.mustChangePassword));

  const refreshRoster = useCallback(async () => {
    const version = ++latestRosterRequest.current;
    try {
      const result = await apiRequest("/api/staff/children");
      if (version === latestRosterRequest.current) {
        setRoster(result);
        setRosterError("");
      }
    } catch (error) {
      if (version === latestRosterRequest.current) setRosterError(error.message);
    }
  }, []);

  useEffect(() => {
    if (currentUser.mustChangePassword) return;
    refreshRoster();
    window.addEventListener("focus", refreshRoster);
    return () => {
      window.removeEventListener("focus", refreshRoster);
      latestRosterRequest.current++;
    };
  }, [currentUser.mustChangePassword, refreshRoster]);

  async function processRequest(request, status) {
    await apiRequest(`/api/staff/child-requests/${encodeURIComponent(request.requestId)}`, {
      method: "PATCH",
      body: { status },
    });
    await Promise.all([queue.onRetry(), refreshRoster()]);
    const action = request.type === "Remove" ? "Withdrawal" : "Enrollment";
    return `${action} request ${status.toLowerCase()} for ${request.firstName} ${request.lastName}.`;
  }

  async function recordAttendance({ child, ...entry }) {
    const path = `/api/staff/children/${encodeURIComponent(child.firstName)}/${encodeURIComponent(child.lastName)}/attendance`;
    try {
      await apiRequest(path, { method: "POST", body: entry });
    } finally {
      await refreshRoster();
    }
  }

  const children = roster?.children || [];
  const rosterStatus = rosterError
    ? <div role="alert">{rosterError} <button type="button" onClick={refreshRoster}>Reload roster</button></div>
    : !roster ? <p role="status">Loading children…</p> : null;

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
        <Routes>
          <Route index element={rosterStatus || (queue.isLoading ? <p role="status">Loading requests…</p> : queue.error ? <div role="alert">{queue.error} <button type="button" onClick={queue.onRetry}>Reload requests</button></div> : <StaffHomePage today={roster.today} requests={queue.requests} children={children} />)} />
          <Route path="profile" element={<UserProfilePage users={[currentUser]} currentUser={currentUser} isSelfProfile backPath="/staff" />} />
          <Route path="attendance" element={rosterStatus || <AttendancePage today={roster.today} children={children} recordAttendance={recordAttendance} refreshRoster={refreshRoster} />} />
          <Route path="directory" element={rosterStatus || <ChildrenPage children={children} />} />
          <Route path="directory/:firstName/:lastName" element={rosterStatus || <StaffChildProfile children={children} />} />
          <Route path="directory/archived-billing" element={<ArchivedBillingPage />} />
          <Route path="requests" element={<RequestsPage {...queue} onDecision={processRequest} isStaff />} />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Routes>
      </main>
    </div>
  );
}
