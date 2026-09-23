import { Navigate, Route, Routes } from "react-router-dom";
import { useState } from "react";
import ChangePasswordModal from "../components/ChangePasswordModal";
import SideMenu from "../components/SideMenu";
import CaretakerHomePage from "../pages/caretaker/CaretakerHomePage";
import CaretakerChildrenPage from "../pages/caretaker/CaretakerChildrenPage";
import CaretakerAdmissionPage from "../pages/caretaker/CaretakerAdmissionPage";
import CaretakerPaymentsPage from "../pages/caretaker/CaretakerPaymentsPage";
import ChildrenProfilePage from "../pages/children/ChildrenProfilePage";
import useChildren from "../hooks/useChildren";
import useRequests from "../hooks/useRequests";
import useUsers from "../hooks/useUsers";

export default function CaretakerPortal({ currentUser, logOut, onChangePassword }) {
  const { children, addChildPaymentRecord } = useChildren();
  const { requests, addRequest } = useRequests("child");
  const { users } = useUsers();
  const caretaker = users.find((user) => user.username === currentUser.username);
  const myChildren = children.filter(
    (child) => !child.isArchived && child.primaryCaretakerId === caretaker?.id
  );
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="app-layout">
      <SideMenu
        currentUser={currentUser}
        logOut={logOut}
        onOpenPasswordModal={() => setIsModalOpen(true)}
        role="Caretaker"
      />
      <ChangePasswordModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onChangePassword={(current, next) => onChangePassword(current, next, "Caretaker")}
      />
      <main>
        <Routes>
          <Route index element={<CaretakerHomePage currentUser={caretaker} children={children} requests={requests} />} />
          <Route path="children" element={<CaretakerChildrenPage children={myChildren} />} />
          <Route path="children/:childId/profile" element={<ChildrenProfilePage children={myChildren} addChildPaymentRecord={addChildPaymentRecord} basePath="/caretaker/children" />} />
          <Route path="requests/new" element={<CaretakerAdmissionPage currentUser={caretaker} addRequest={addRequest} />} />
          <Route path="payments" element={<CaretakerPaymentsPage children={myChildren} />} />
          <Route path="payment-billing" element={<CaretakerPaymentsPage children={myChildren} />} />
          <Route path="payments-and-billing" element={<CaretakerPaymentsPage children={myChildren} />} />
          <Route path="*" element={<Navigate to="/caretaker" replace />} />
        </Routes>
      </main>
    </div>
  );
}
